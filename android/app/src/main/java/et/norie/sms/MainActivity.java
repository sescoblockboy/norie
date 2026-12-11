package et.norie.sms;

import android.Manifest;
import android.app.Activity;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.InputType;
import android.text.format.DateUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** One simple screen: connect your Norie key, allow SMS, and see what is waiting / sent. */
public class MainActivity extends Activity {
    static final int PINK = 0xFFF4687F, INK = 0xFF3A2A2E, MUTED = 0xFF8A7478, CREAM = 0xFFFFF8EE;
    private TextView status;
    private EditText keyBox;
    private final Handler ui = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(CREAM);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(CREAM);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        int p = dp(20);
        col.setPadding(p, dp(28), p, p);
        sv.addView(col);

        TextView h = text("Norie SMS", 28, INK, true);
        col.addView(h);
        col.addView(text("Catches your bank messages — even offline — and sends them to Norie when you have internet.", 15, MUTED, false));

        status = text("", 15, INK, false);
        status.setPadding(dp(16), dp(14), dp(16), dp(14));
        status.setBackground(round(0xFFFFFFFF, 18));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(18);
        col.addView(status, lp);

        col.addView(label("1. Your Norie key"));
        keyBox = new EditText(this);
        keyBox.setHint("Paste the key from Norie → Settings → Account → More");
        keyBox.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        keyBox.setSingleLine(true);
        keyBox.setText(Store.key(this));
        keyBox.setBackground(round(0xFFFFFFFF, 14));
        keyBox.setPadding(dp(14), dp(12), dp(14), dp(12));
        col.addView(keyBox, new LinearLayout.LayoutParams(-1, -2));
        LinearLayout row = new LinearLayout(this);
        row.addView(button("Paste", false, v -> {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null && cm.hasPrimaryClip() && cm.getPrimaryClip().getItemCount() > 0) {
                CharSequence t = cm.getPrimaryClip().getItemAt(0).coerceToText(this);
                if (t != null) keyBox.setText(t.toString().trim());
            }
        }), weight());
        row.addView(button("Save key", true, v -> { Store.setKey(this, keyBox.getText().toString()); toast("Key saved"); sendNow(); }), weight());
        col.addView(row);

        col.addView(label("2. Allow SMS"));
        col.addView(button("Allow reading bank SMS", true, v -> askSms()));
        col.addView(small("If Android says “Restricted setting”: open App info → ⋮ (top right) → Allow restricted settings, then try again."));

        col.addView(label("3. Keep it running"));
        col.addView(button("Don’t let battery saver stop it", false, v -> {
            try { startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
            catch (Exception e) { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
        }));
        col.addView(small("Find “Norie SMS” and choose “Don’t optimize” / “Unrestricted”."));

        col.addView(label("Tools"));
        col.addView(button("Send waiting messages now", false, v -> sendNow()));
        col.addView(button("Import my last 30 days of bank SMS", false, v -> {
            if (!hasSms()) { askSms(); return; }
            new Thread(() -> {
                int n = Inbox.scan(getApplicationContext(), 30);
                ui.post(() -> { toast(n + " message" + (n == 1 ? "" : "s") + " found"); sendNow(); });
            }).start();
        }));
        col.addView(small("Only messages with a birr amount (ETB / Birr / ብር) ever leave the phone. Norie keeps the ones from your banks."));

        setContentView(sv);
        handleLink(getIntent());
        UploadJob.schedulePeriodic(this);
    }

    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); handleLink(i); }

    @Override
    protected void onResume() { super.onResume(); paint(); if (hasSms() && !Store.key(this).isEmpty()) sendNow(); }

    private void handleLink(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"noriesms".equals(u.getScheme())) return;
        String k = u.getQueryParameter("key");
        if (k != null && !k.trim().isEmpty()) {
            Store.setKey(this, k);
            keyBox.setText(k.trim());
            toast("Connected to your Norie account");
            if (!hasSms()) askSms();
            else new Thread(() -> { Inbox.scan(getApplicationContext(), 3); ui.post(this::sendNow); }).start();
        }
        paint();
    }

    private boolean hasSms() {
        return checkSelfPermission(Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
                && checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED;
    }

    private void askSms() {
        requestPermissions(new String[]{Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS}, 7);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (hasSms()) { toast("SMS allowed ✓"); new Thread(() -> { Inbox.scan(getApplicationContext(), 3); ui.post(this::sendNow); }).start(); }
        paint();
    }

    private void sendNow() {
        final Context c = getApplicationContext();
        UploadJob.schedulePeriodic(c);
        status.setText("Sending…");
        new Thread(() -> {
            int r = Store.upload(c);
            if (r == Store.RETRY) UploadJob.sendSoon(c);   // offline: Android sends it when data comes back
            ui.post(this::paint);
        }).start();
    }

    private void paint() {
        if (status == null) return;
        boolean key = !Store.key(this).isEmpty(), sms = hasSms();
        int q = Store.queued(this), res = Store.sp(this).getInt("lastResult", -1);
        long last = Store.sp(this).getLong("lastSent", 0);
        StringBuilder s = new StringBuilder();
        s.append(key ? "✓ Connected to Norie" : "✗ No key yet — step 1").append('\n');
        s.append(sms ? "✓ SMS allowed" : "✗ SMS not allowed — step 2").append('\n');
        s.append(q == 0 ? "✓ Nothing waiting" : "⏳ " + q + " message" + (q == 1 ? "" : "s") + " waiting for internet").append('\n');
        if (res == Store.BAD_KEY) s.append("✗ Norie did not accept the key — copy it again\n");
        s.append(last > 0 ? "Last sent " + DateUtils.getRelativeTimeSpanString(last) : "Nothing sent yet");
        status.setText(s.toString());
    }

    /* ---------- tiny UI helpers ---------- */
    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView text(String t, int sp, int color, boolean bold) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(color);
        v.setLineSpacing(0, 1.15f);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        return v;
    }

    private TextView label(String t) {
        TextView v = text(t, 13, PINK, true);
        v.setAllCaps(true);
        v.setPadding(0, dp(22), 0, dp(8));
        return v;
    }

    private TextView small(String t) {
        TextView v = text(t, 13, MUTED, false);
        v.setPadding(dp(4), dp(6), dp(4), 0);
        return v;
    }

    private Button button(String t, boolean main, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(15);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(main ? Color.WHITE : PINK);
        b.setBackground(round(main ? PINK : 0x22F4687F, 16));
        b.setGravity(Gravity.CENTER);
        b.setOnClickListener(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(50));
        lp.topMargin = dp(8);
        b.setLayoutParams(lp);
        return b;
    }

    private LinearLayout.LayoutParams weight() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(50), 1);
        lp.topMargin = dp(8);
        lp.rightMargin = dp(4);
        lp.leftMargin = dp(4);
        return lp;
    }

    private GradientDrawable round(int color, int r) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(r));
        return g;
    }

    private void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_SHORT).show(); }
}
