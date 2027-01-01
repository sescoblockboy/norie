package et.norie.sms;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** After a restart or an app update: start the 15-minute safety check again and send anything waiting. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        UploadJob.schedulePeriodic(c);
        UploadJob.sendSoon(c);
        WatchService.start(c);
    }
}
