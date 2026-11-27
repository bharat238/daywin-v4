package com.daywin.app;

import android.app.Activity;
import android.graphics.Color;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Tiny helper so the Android navigation bar follows the app's light/dark theme. */
@CapacitorPlugin(name = "DayWinChrome")
public class DayWinChromePlugin extends Plugin {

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
