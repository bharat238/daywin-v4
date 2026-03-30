package com.daywin.app

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/**
 * DayWinWidget
 * Simple 1x1 widget that acts like a dynamic icon.
 */
class DayWinWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        // Initial drawing for the widget when first added
        val iconManager = DayWinIconManager(context)
        val bitmap = iconManager.drawRingIcon(emptyMap(), 192, 0)
        
        for (appWidgetId in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.daywin_widget)
            views.setImageViewBitmap(R.id.widget_icon, bitmap)
            views.setTextViewText(R.id.widget_text, "0%")
            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }

    override fun onEnabled(context: Context) {
        // Widget created
    }

    override fun onDisabled(context: Context) {
        // Last instance deleted
    }
}
