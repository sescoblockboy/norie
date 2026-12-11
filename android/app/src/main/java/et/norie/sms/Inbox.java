package et.norie.sms;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.provider.Telephony;

/** Reads the phone's SMS inbox for money messages newer than the last check (catches anything the receiver missed). */
final class Inbox {
    private Inbox() {}

    /** @param days 0 = since the last check (first time: 3 days); otherwise look back this many days */
    static int scan(Context c, int days) {
        if (c.checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) return 0;
        long now = System.currentTimeMillis();
        long since = days > 0 ? now - days * 86_400_000L : Store.sp(c).getLong("scanAt", now - 3 * 86_400_000L);
        int added = 0;
        long newest = since;
        String[] cols = {Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE};
        try (Cursor cur = c.getContentResolver().query(Telephony.Sms.Inbox.CONTENT_URI, cols,
                Telephony.Sms.DATE + " > ?", new String[]{String.valueOf(since)}, Telephony.Sms.DATE + " ASC")) {
            if (cur == null) return 0;
            int n = 0;
            while (cur.moveToNext() && n++ < 3000) {
                String from = cur.getString(0), body = cur.getString(1);
                long ts = cur.getLong(2);
                if (ts > newest) newest = ts;
                if (Store.enqueue(c, from, body, ts)) added++;
            }
        } catch (Exception ignored) {}
        if (days == 0 || newest > Store.sp(c).getLong("scanAt", 0)) Store.sp(c).edit().putLong("scanAt", Math.max(newest, Store.sp(c).getLong("scanAt", 0))).apply();
        return added;
    }

    static int scan(Context c, boolean full) { return scan(c, full ? 30 : 0); }
}
