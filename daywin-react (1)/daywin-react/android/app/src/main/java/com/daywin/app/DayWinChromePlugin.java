package com.daywin.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Tiny helper so the Android navigation bar follows the app's light/dark theme. */
@CapacitorPlugin(name = "DayWinChrome")
public class DayWinChromePlugin extends Plugin {

    private void launch(Intent i) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
    }

    /** Is DayWin exempt from battery optimisation? When not, Android may delay or drop alarms while the phone idles. */
    @PluginMethod
    public void getBatteryStatus(PluginCall call) {
        JSObject ret = new JSObject();
        boolean ok = false;
        try {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            ok = pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
        } catch (Exception e) {
            ok = false;
        }
        ret.put("unrestricted", ok);
        call.resolve(ret);
    }

    /** Ask Android to exempt DayWin from battery optimisation (one tap "Allow" dialog). */
    @PluginMethod
    public void requestUnrestrictedBattery(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            i.setData(Uri.parse("package:" + getContext().getPackageName()));
            launch(i);
        } catch (Exception e) {
            try {
                launch(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception e2) {
                // nothing else to try
            }
        }
        call.resolve();
    }

    /** Open this app's notification settings page. */
    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
                launch(i);
            } else {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(Uri.parse("package:" + getContext().getPackageName()));
                launch(i);
            }
        } catch (Exception e) {
            try {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(Uri.parse("package:" + getContext().getPackageName()));
                launch(i);
            } catch (Exception e2) {
                // ignore
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void setNavigationBar(final PluginCall call) {
        final String color = call.getString("color", "#F5F5F7");
        final boolean darkIcons = Boolean.TRUE.equals(call.getBoolean("darkIcons", true));
        final Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    Window window = activity.getWindow();
                    window.setNavigationBarColor(Color.parseColor(color));
                    WindowInsetsControllerCompat controller =
                        WindowCompat.getInsetsController(window, window.getDecorView());
                    controller.setAppearanceLightNavigationBars(darkIcons);
                    call.resolve();
                } catch (Exception e) {
                    call.reject(e.getMessage());
                }
            }
        });
    }
}
