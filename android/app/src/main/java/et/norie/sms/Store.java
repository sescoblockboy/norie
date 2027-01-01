package et.norie.sms;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.regex.Pattern;

/** The offline queue: every bank SMS is saved on the phone first, then uploaded when there is internet. */
final class Store {
    static final String SB_URL = "https://medaaoiunclooqmmjrzq.supabase.co/rest/v1/rpc/sms_ingest";
    static final String SB_KEY = "sb_publishable_Agv4PmjAqyrFtwYyCJTFbA_iY4ElXwv";

    /** an amount in birr: "ETB 1,000.00", "Birr 50", "1,000.00 ETB", "500 ብር" */
    static final Pattern MONEY = Pattern.compile(
            "(?:ETB|Birr|Br)\\.?\\s*[\\d,]+|[\\d,]+\\.\\d{2}\\s*(?:ETB|Birr)|[\\d,]+(?:\\.\\d+)?\\s*ብር",
            Pattern.CASE_INSENSITIVE);

    static final int OK = 0, RETRY = 1, BAD_KEY = 2, NO_KEY = 3;

    private Store() {}

    static SharedPreferences sp(Context c) {
        return c.getSharedPreferences("norie", Context.MODE_PRIVATE);
    }

    static String key(Context c) { return sp(c).getString("key", "").trim(); }

    static void setKey(Context c, String k) { sp(c).edit().putString("key", k == null ? "" : k.trim()).apply(); }

    static boolean looksLikeMoney(String body) { return body != null && MONEY.matcher(body).find(); }

    private static String hash(String from, String body) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] d = md.digest((from + "\n" + body.replaceAll("\\s+", " ").trim()).getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 10; i++) sb.append(String.format("%02x", d[i]));
            return sb.toString();
        } catch (Exception e) {
            return Integer.toHexString((from + body).hashCode());
        }
    }

    private static JSONArray arr(Context c, String name) {
        try { return new JSONArray(sp(c).getString(name, "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static synchronized int queued(Context c) { return arr(c, "q").length(); }

    /** @return true when the message was new and is now waiting to be sent */
    static synchronized boolean enqueue(Context c, String from, String body, long ts) {
        if (!looksLikeMoney(body)) return false;
        String h = hash(from == null ? "" : from, body);
        JSONArray seen = arr(c, "seen");
        for (int i = 0; i < seen.length(); i++) if (h.equals(seen.optString(i))) return false;
        try {
            JSONArray q = arr(c, "q");
            q.put(new JSONObject().put("f", from == null ? "" : from).put("b", body).put("t", ts).put("h", h));
            JSONArray s2 = new JSONArray();
            int start = Math.max(0, seen.length() - 799);
            for (int i = start; i < seen.length(); i++) s2.put(seen.optString(i));
            s2.put(h);
            sp(c).edit().putString("q", q.toString()).putString("seen", s2.toString()).apply();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static String iso(long ts) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date(ts));
    }

    /** Sends everything that is waiting. Network work: never call on the main thread. */
    private static final Object SENDING = new Object();

    static int upload(Context c) {
        synchronized (SENDING) { return uploadNow(c); }
    }

    private static int uploadNow(Context c) {
        String key = key(c);
        if (key.isEmpty()) return NO_KEY;
        JSONArray q;
        synchronized (Store.class) { q = arr(c, "q"); }
        int result = OK, sent = 0;
        java.util.HashSet<String> done = new java.util.HashSet<>();
        for (int i = 0; i < q.length(); i++) {
            JSONObject m = q.optJSONObject(i);
            if (m == null) continue;
            String from = m.optString("f").replace('\n', ' ').trim();
            if (from.isEmpty()) from = "SMS";
            String text = iso(m.optLong("t", System.currentTimeMillis())) + "\n" + from + "\n" + m.optString("b").trim() + "\n#####\n";
            int r = post(key, text);
            if (r == OK) { done.add(m.optString("h")); sent++; }
            else { result = r; if (r == BAD_KEY) break; }
        }
        synchronized (Store.class) {
            JSONArray now = arr(c, "q"), keep = new JSONArray();
            for (int i = 0; i < now.length(); i++) {
                JSONObject m = now.optJSONObject(i);
                if (m != null && !done.contains(m.optString("h"))) keep.put(m);
            }
            SharedPreferences.Editor e = sp(c).edit().putString("q", keep.toString())
                    .putLong("lastTry", System.currentTimeMillis()).putInt("lastResult", result);
            if (sent > 0) e.putLong("lastSent", System.currentTimeMillis()).putInt("sentTotal", sp(c).getInt("sentTotal", 0) + sent);
            e.apply();
        }
        return result;
    }

    private static int post(String key, String text) {
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(SB_URL).openConnection();
            h.setConnectTimeout(15000);
            h.setReadTimeout(20000);
            h.setRequestMethod("POST");
            h.setDoOutput(true);
            h.setRequestProperty("apikey", SB_KEY);
            h.setRequestProperty("Content-Type", "application/json");
            byte[] body = new JSONObject().put("p_secret", key).put("p_q", text).toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream o = h.getOutputStream()) { o.write(body); }
            int code = h.getResponseCode();
            String resp = read(code < 400 ? h.getInputStream() : h.getErrorStream());
            if (code >= 500) return RETRY;
            if (code >= 400) return resp.toLowerCase(Locale.US).contains("secret") || code == 401 || code == 403 ? BAD_KEY : RETRY;
            try {
                Object j = new org.json.JSONTokener(resp).nextValue();
                if (j instanceof JSONObject) {
                    String st = ((JSONObject) j).optString("status", "ok");
                    if (!"ok".equalsIgnoreCase(st)) return BAD_KEY;
                }
            } catch (Exception ignored) {}
            return OK;
        } catch (Exception e) {
            return RETRY;   // offline or timeout: stays in the queue
        } finally {
            if (h != null) h.disconnect();
        }
    }

    private static String read(InputStream in) {
        if (in == null) return "";
        StringBuilder sb = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String l;
            while ((l = r.readLine()) != null && sb.length() < 4000) sb.append(l);
        } catch (Exception ignored) {}
        return sb.toString();
    }
}
