package et.norie.sms;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.database.ContentObserver;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;

/**
 * Keeps Norie SMS alive in the background with a small, silent notification.
 * Phones like Tecno, Infinix, itel, Xiaomi and Samsung stop apps that have no visible work,
 * and a stopped app receives no SMS. While this runs:
 *  - the SMS receiver keeps working, and
 *  - it also watches the SMS inbox itself, so a message is caught even if the receiver was skipped.
 */
public class WatchService extends Service {
    static final String CH = "watch";
    static final int NOTE_ID = 11;
    private HandlerThread th;
    private Handler h;
    private ContentObserver obs;
    private final Runnable work = () -> {
        Context c = getApplicationContext();
        try {
            if (Inbox.scan(c, false) > 0 || Store.queued(c) > 0) {
                int r = Store.upload(c);
                if (r == Store.RETRY) UploadJob.sendSoon(c);
            }
        } catch (Throwable ignored) {}
    };

    static void start(Context c) {
        if (!Store.sp(c).getBoolean("watch", true)) return;
        try {
            Intent i = new Intent(c, WatchService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Throwable ignored) {
            // Android refused a start from the background: the 15-minute check still runs.
        }
    }

    static void stop(Context c) { c.stopService(new Intent(c, WatchService.class)); }

    @Override
    public void onCreate() {
        super.onCreate();
        goForeground();
        th = new HandlerThread("norie-watch");
        th.start();
        h = new Handler(th.getLooper());
        obs = new ContentObserver(h) {
            @Override public void onChange(boolean self, Uri uri) {
                h.removeCallbacks(work);
                h.postDelayed(work, 2500);   // wait for the SMS to be fully written
            }
        };
        try { getContentResolver().registerContentObserver(Uri.parse("content://sms"), true, obs); } catch (Throwable ignored) {}
        h.post(work);
        UploadJob.schedulePeriodic(this);
    }

    private void goForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CH, "Watching for bank SMS", NotificationManager.IMPORTANCE_MIN);
            ch.setShowBadge(false);
            ch.setSound(null, null);
            if (nm != null) nm.createNotificationChannel(ch);
            b = new Notification.Builder(this, CH);
        } else {
            b = new Notification.Builder(this).setPriority(Notification.PRIORITY_MIN);
        }
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = b.setSmallIcon(android.R.drawable.ic_dialog_email)
                .setContentTitle("Norie is catching your bank SMS")
                .setContentText("Works in the background, even offline.")
                .setOngoing(true)
                .setContentIntent(open)
                .build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(NOTE_ID, n);
        } catch (Throwable ignored) {}
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        if (h != null) h.post(work);
        return START_STICKY;   // Android restarts it if it is killed
    }

    @Override
    public void onTaskRemoved(Intent root) {
        // swiped away from recents: ask Android to bring it back
        UploadJob.sendSoon(this);
        super.onTaskRemoved(root);
    }

    @Override
    public void onDestroy() {
        try { getContentResolver().unregisterContentObserver(obs); } catch (Throwable ignored) {}
        if (th != null) th.quitSafely();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }
}
