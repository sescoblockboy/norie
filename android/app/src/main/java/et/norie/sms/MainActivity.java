package et.norie.sms;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.os.Build;
import android.os.PowerManager;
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
    private Button bKey, bSms, bNote, bBat, bAuto;
    private TextView hKey, hSms, hNote, hBat, hAuto;
    private boolean askedAuto, askedBat, askedSms;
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
        bKey = button("Save key", true, v -> {
            String k = keyBox.getText().toString().trim();
            if (k.isEmpty()) { toast("Paste your key first"); return; }
            Store.setKey(this, k); toast("Key saved"); sendNow(); paint();
        });
        row.addView(bKey, weight());
        col.addView(row);
        col.addView(hKey = help("In Norie open Settings → Finance setup → Android → Connect. That fills the key in for you. Or copy the key there and tap Paste, then Save key."));

        col.addView(label("2. Allow SMS"));
        col.addView(bSms = button("Allow reading bank SMS", true, v -> askSms()));
        col.addView(hSms = help("Tap the button, then tap Allow. If Android says “Restricted setting”: open App info → ⋮ (top right) → Allow restricted settings, then tap the button again."));

        col.addView(label("3. Allow notifications"));
        col.addView(bNote = button("Allow notifications", true, v -> askNote()));
        col.addView(hNote = help("Tap Allow. Norie shows one quiet notification so your phone doesn’t close it."));

        col.addView(label("4. Keep it running in the background"));
        col.addView(bBat = button("Allow running in background", true, v -> askBattery()));
        col.addView(hBat = help("Tap the button, then tap Allow. This stops battery saver from closing Norie SMS."));
        col.addView(bAuto = button("Turn on Auto-start", true, v -> { askedAuto = true; openAutoStart(); }));
        col.addView(hAuto = help(autoStartTip()));
        col.addView(small("Don’t swipe Norie SMS away from recent apps. You can lock it there: open recent apps, hold Norie SMS, tap the lock."));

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
        WatchService.start(this);
    }

    private boolean batteryFree() {
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
    }

    private void askBattery() {
        if (batteryFree()) { toast("Already allowed ✓"); return; }
        askedBat = true;
        try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); }
        catch (Exception e) {
            try { startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
            catch (Exception e2) { appInfo(); }
        }
    }

    private boolean noteOk() {
        return Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private void askNote() {
        if (noteOk()) { toast("Already allowed ✓"); return; }
        if (Store.sp(this).getBoolean("noteAsked", false) && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
            guide("Allow notifications in settings", "1. Tap Open settings\n2. Tap Notifications\n3. Turn on Allow notifications\n4. Come back here");
            return;
        }
        Store.sp(this).edit().putBoolean("noteAsked", true).apply();
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 8);
    }

    private boolean autoOk() { return Store.sp(this).getBoolean("autoDone", false); }

    private void guide(String title, String steps) {
        new AlertDialog.Builder(this).setTitle(title).setMessage(steps)
            .setPositiveButton("Open settings", (d, w) -> appInfo())
            .setNegativeButton("Later", null).show();
    }

    private void appInfo() {
        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
    }

    private static final String[][] AUTO = {
        {"com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"},          // Tecno, Infinix, itel
        {"com.transsion.phonemanager", "com.cyin.himgr.autostart.AutoStartActivity"},
        {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"}, // Xiaomi, Redmi, POCO
        {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"}, // Oppo, Realme
        {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"},
        {"com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"},
        {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"}, // Vivo
        {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"}, // Huawei
        {"com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"},     // Samsung
    };

    private void openAutoStart() {
        for (String[] a : AUTO) {
            try {
                Intent i = new Intent().setComponent(new ComponentName(a[0], a[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (getPackageManager().resolveActivity(i, 0) == null) continue;
                startActivity(i);
                toast("Find Norie SMS and turn it on");
                return;
            } catch (Exception ignored) {}
        }
        appInfo();
        toast("Open Battery and choose Unrestricted");
    }

    private String autoStartTip() {
        String m = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase();
        if (m.contains("tecno") || m.contains("infinix") || m.contains("itel"))
            return "Phone Master → Auto-start → turn on Norie SMS. Also Settings → Battery → App launch → Norie SMS → Manage manually, all on.";
        if (m.contains("xiaomi") || m.contains("redmi") || m.contains("poco"))
            return "Turn on Autostart for Norie SMS. Then App info → Battery saver → No restrictions.";
        if (m.contains("samsung"))
            return "Battery → Background usage limits → make sure Norie SMS is not in “Sleeping apps”. Set App info → Battery → Unrestricted.";
        if (m.contains("oppo") || m.contains("realme") || m.contains("oneplus"))
            return "Turn on Auto launch for Norie SMS, and App info → Battery → Allow background activity.";
        if (m.contains("huawei") || m.contains("honor"))
            return "App launch → Norie SMS → Manage manually, turn everything on.";
        return "If your phone has an Auto-start or App launch setting, turn it on for Norie SMS.";
    }

    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); handleLink(i); }

    @Override
    protected void onResume() {
        super.onResume();
        if (askedAuto) {
            askedAuto = false;
            new AlertDialog.Builder(this).setTitle("Did you turn on Auto-start?")
                .setMessage("Did you find Norie SMS and switch it on?")
                .setPositiveButton("Yes, it’s on", (d, w) -> { Store.sp(this).edit().putBoolean("autoDone", true).apply(); toast("Great ✓"); paint(); })
                .setNegativeButton("Not yet", (d, w) -> guide("Turn on Auto-start", autoStartTip() + "\n\nIf you can’t find it: tap Open settings → Battery → Unrestricted (or Allow background activity)."))
                .show();
        }
        if (askedBat) {
            askedBat = false;
            if (!batteryFree()) guide("Allow running in background",
                "It’s not allowed yet. Do this:\n\n1. Tap Open settings\n2. Tap Battery (or App battery usage)\n3. Choose Unrestricted / Don’t optimize / No restrictions\n4. Come back here");
        }
        paint(); if (hasSms() && !Store.key(this).isEmpty()) sendNow(); }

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
        if (hasSms()) { toast("Already allowed ✓"); return; }
        if (Store.sp(this).getBoolean("smsAsked", false) && !shouldShowRequestPermissionRationale(Manifest.permission.READ_SMS)) {
            guide("Allow SMS in settings",
                "Android won’t show the pop-up again. Do this:\n\n1. Tap Open settings\n2. Tap Permissions → SMS → Allow\n3. If SMS is greyed out: tap ⋮ (top right) → Allow restricted settings, then try step 2 again\n4. Come back here");
            return;
        }
        Store.sp(this).edit().putBoolean("smsAsked", true).apply();
        askedSms = true;
        requestPermissions(new String[]{Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS}, 7);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == 8) { if (noteOk()) { WatchService.start(this); toast("Notifications allowed ✓"); } paint(); return; }
        if (code == 7 && !hasSms() && askedSms) { askedSms = false; guide("SMS not allowed yet", "Norie can’t see bank SMS without this.\n\n1. Tap Open settings\n2. Permissions → SMS → Allow\n3. If it’s greyed out: ⋮ (top right) → Allow restricted settings, then step 2\n4. Come back here"); }
        if (hasSms()) { WatchService.start(this); toast("SMS allowed ✓"); new Thread(() -> { Inbox.scan(getApplicationContext(), 3); ui.post(this::sendNow); }).start(); }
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

    private void mark(Button b, TextView h, boolean done, String todo, String ok) {
        if (b == null) return;
        b.setText(done ? "✓  " + ok : todo);
        b.setTextColor(done ? 0xFFA88A90 : Color.WHITE);
        b.setBackground(round(done ? 0xFFF1E4E7 : PINK, 16));
        if (h != null) h.setVisibility(done ? View.GONE : View.VISIBLE);
    }

    private void paint() {
        if (status == null) return;
        mark(bKey, hKey, !Store.key(this).isEmpty() && Store.sp(this).getInt("lastResult", -1) != Store.BAD_KEY, "Save key", "Key saved");
        mark(bSms, hSms, hasSms(), "Allow reading bank SMS", "SMS allowed");
        mark(bNote, hNote, noteOk(), "Allow notifications", "Notifications allowed");
        mark(bBat, hBat, batteryFree(), "Allow running in background", "Runs in the background");
        mark(bAuto, hAuto, autoOk(), "Turn on Auto-start", "Auto-start is on");
        boolean key = !Store.key(this).isEmpty(), sms = hasSms();
        int q = Store.queued(this), res = Store.sp(this).getInt("lastResult", -1);
        long last = Store.sp(this).getLong("lastSent", 0);
        StringBuilder s = new StringBuilder();
        s.append(key ? "✓ Connected to Norie" : "✗ No key yet — step 1").append('\n');
        s.append(sms ? "✓ SMS allowed" : "✗ SMS not allowed — step 2").append('\n');
        s.append(noteOk() ? "" : "⚠ Notifications off — step 3\n");
        s.append(batteryFree() ? "✓ Runs in the background" : "⚠ Battery saver can stop it — step 4").append('\n');
        if (!autoOk()) s.append("⚠ Auto-start not confirmed — step 4\n");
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

    private TextView help(String t) {
        TextView v = text(t, 13, 0xFFB5475B, false);
        v.setPadding(dp(12), dp(10), dp(12), dp(10));
        v.setBackground(round(0x14F4687F, 12));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(6);
        v.setLayoutParams(lp);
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
