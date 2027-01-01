package et.norie.sms;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/**
 * Two jobs, both wait for internet by themselves (Android runs them the moment data or Wi-Fi comes back):
 *  - SEND: right after an SMS arrives. Retries with back-off while offline.
 *  - CHECK: every 15 minutes, reads the SMS inbox for anything the receiver missed
 *    (phone restarted, app killed, battery saver) and sends it.
 */
public class UploadJob extends JobService {
    static final int SEND = 1, CHECK = 2;

    @Override
    public boolean onStartJob(JobParameters p) {
        final Context c = getApplicationContext();
        WatchService.start(c);   // bring the watcher back if the phone stopped it
        new Thread(() -> {
            boolean retry = false;
            try {
                Inbox.scan(c, false);
                int r = Store.upload(c);
                retry = r == Store.RETRY && p.getJobId() == SEND;
            } catch (Throwable ignored) {
                retry = p.getJobId() == SEND;
            }
            jobFinished(p, retry);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true;   // stopped (lost the connection): try again later
    }

    static void sendSoon(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        js.schedule(new JobInfo.Builder(SEND, new ComponentName(c, UploadJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setBackoffCriteria(30_000, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                .build());
    }

    static void schedulePeriodic(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        for (JobInfo j : js.getAllPendingJobs()) if (j.getId() == CHECK) return;
        js.schedule(new JobInfo.Builder(CHECK, new ComponentName(c, UploadJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(15 * 60 * 1000L)
                .setPersisted(true)
                .build());
    }
}
