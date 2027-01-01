package et.norie.sms;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;

import java.util.LinkedHashMap;
import java.util.Map;

/** A new SMS arrived: if it is about money, save it on the phone and ask for an upload (runs when online). */
public class SmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(i.getAction())) return;
        SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(i);
        if (parts == null || parts.length == 0) return;
        Map<String, StringBuilder> bySender = new LinkedHashMap<>();
        Map<String, Long> when = new LinkedHashMap<>();
        for (SmsMessage m : parts) {
            if (m == null) continue;
            String from = m.getDisplayOriginatingAddress();
            if (from == null) from = "";
            StringBuilder sb = bySender.get(from);
            if (sb == null) { sb = new StringBuilder(); bySender.put(from, sb); when.put(from, m.getTimestampMillis()); }
            String b = m.getDisplayMessageBody();
            if (b != null) sb.append(b);
        }
        boolean any = false;
        for (Map.Entry<String, StringBuilder> e : bySender.entrySet()) {
            Long ts = when.get(e.getKey());
            if (Store.enqueue(c, e.getKey(), e.getValue().toString(), ts == null || ts <= 0 ? System.currentTimeMillis() : ts)) any = true;
        }
        WatchService.start(c);
        if (!any) return;
        // send right away (Android gives a receiver ~10 s); if that fails, the job sends it when online
        final PendingResult pr = goAsync();
        final Context app = c.getApplicationContext();
        new Thread(() -> {
            try { if (Store.upload(app) != Store.OK) UploadJob.sendSoon(app); }
            catch (Throwable t) { UploadJob.sendSoon(app); }
            finally { pr.finish(); }
        }).start();
    }
}
