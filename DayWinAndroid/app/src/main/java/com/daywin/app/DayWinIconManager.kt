package com.daywin.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.*
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.widget.RemoteViews
import kotlin.math.cos
import kotlin.math.sin

/**
 * DayWinIconManager
 * Draws the 8-ring progress icon dynamically and applies it to:
 * 1. Dynamic Shortcuts (long-press menu)
 * 2. Pinned Shortcuts (Home screen "icons")
 * 3. App Widgets (1x1 icons)
 */
class DayWinIconManager(private val context: Context) {

    // Colors matching React app exactly - Outermost to Innermost
    private val CATS = listOf(
        Pair("Personal",  "#5F6368"),
        Pair("Startup",   "#1A73E8"),
        Pair("Career",    "#9334E6"),
        Pair("Education", "#F9AB00"),
        Pair("Health",    "#0F9D58"),
        Pair("Spiritual", "#EA4335"),
        Pair("Mental",    "#0097A7"),
        Pair("Learning",  "#E8710A"),
    )

    private val mainHandler = Handler(Looper.getMainLooper())

    fun updateIcon(percentages: Map<String, Int>, overallOverride: Int? = null) {
        mainHandler.post {
            try {
                // Determine accurate overall
                val overall = if (overallOverride != null) {
                    overallOverride
                } else {
                    var totalPct = 0
                    CATS.forEach { (cat, _) -> totalPct += (percentages[cat] ?: 0) }
                    (totalPct / CATS.size)
                }
                
                // ── HIGH FIDELITY UPDATE ──
                // Using 512x512 resolution so the icon stays razor-sharp 
                // when resized on the home screen.
                val bitmap = drawRingIcon(percentages, 512, overall)
                
                applyToShortcuts(bitmap, overall)
                updateAllWidgets(bitmap, overall)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun requestPinDynamicIcon() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val shortcutManager = context.getSystemService(ShortcutManager::class.java) ?: return
            if (shortcutManager.isRequestPinShortcutSupported) {
                val intent = Intent(context, MainActivity::class.java).apply { 
                    action = Intent.ACTION_VIEW 
                }
                val pinShortcutInfo = ShortcutInfo.Builder(context, "daywin_dynamic")
                    .setShortLabel("DayWin")
                    .setIntent(intent)
                    .build()
                
                val successCallback = PendingIntent.getBroadcast(
                    context, 0, shortcutManager.createShortcutResultIntent(pinShortcutInfo), 
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
                )
                shortcutManager.requestPinShortcut(pinShortcutInfo, successCallback.intentSender)
            }
        }
    }

    private fun applyToShortcuts(bitmap: Bitmap, overall: Int) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val shortcutManager = context.getSystemService(ShortcutManager::class.java) ?: return
            val icon = Icon.createWithBitmap(bitmap)
            val label = if (overall > 0) "DayWin $overall%" else "DayWin"

            val shortcut = ShortcutInfo.Builder(context, "daywin_dynamic")
                .setShortLabel(label)
                .setIcon(icon)
                .setIntent(Intent(context, MainActivity::class.java).apply { action = Intent.ACTION_VIEW })
                .build()

            shortcutManager.pushDynamicShortcut(shortcut)
            shortcutManager.updateShortcuts(listOf(shortcut))
        }
    }

    private fun updateAllWidgets(bitmap: Bitmap, overall: Int) {
        val appWidgetManager = AppWidgetManager.getInstance(context) ?: return
        val componentName = ComponentName(context, DayWinWidget::class.java)
        val appWidgetIds = appWidgetManager.getAppWidgetIds(componentName)
        
        if (appWidgetIds.isNotEmpty()) {
            val views = RemoteViews(context.packageName, R.layout.daywin_widget)
            views.setImageViewBitmap(R.id.widget_icon, bitmap)
            views.setTextViewText(R.id.widget_text, "$overall%")
            appWidgetManager.updateAppWidget(appWidgetIds, views)
        }
    }

    fun drawRingIcon(percentages: Map<String, Int>, size: Int, overall: Int): Bitmap {
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)

        // White background with perfect corners
        paint.color = Color.WHITE
        paint.style = Paint.Style.FILL
        val cornerR = size * 0.18f 
        canvas.drawRoundRect(RectF(0f, 0f, size.toFloat(), size.toFloat()), cornerR, cornerR, paint)

        val cx = size / 2f
        val cy = size / 2f
        
        // ── PRECISION LAYOUT ──
        // sw: 0.035, gap: 0.012 -> Total for 8 rings is ~0.37 of radius.
        // This leaves plenty of room for the center and prevents overlapping.
        val sw  = size * 0.036f 
        val gap = size * 0.015f 
        val outerR = size * 0.44f - sw / 2f

        CATS.forEachIndexed { i, (catName, colorHex) ->
            val r = outerR - i * (sw + gap)
            if (r < sw) return@forEachIndexed

            val pct   = percentages[catName] ?: 0
            val color = Color.parseColor(colorHex)

            // Track Background (Subtle)
            paint.style = Paint.Style.STROKE
            paint.strokeWidth = sw
            paint.strokeCap = Paint.Cap.ROUND
            paint.color = color
            paint.alpha = 24 // Very subtle track
            canvas.drawCircle(cx, cy, r, paint)

            // Progress Arc
            if (pct > 0) {
                paint.alpha = 255
                val sweepAngle = 360f * (pct / 100f)
                val oval = RectF(cx - r, cy - r, cx + r, cy + r)
                canvas.drawArc(oval, -90f, sweepAngle, false, paint)

                // High-End Tip Dot
                if (pct > 2) {
                    val tipAngle = Math.toRadians((-90.0 + sweepAngle))
                    val tx = (cx + r * cos(tipAngle)).toFloat()
                    val ty = (cy + r * sin(tipAngle)).toFloat()
                    val dr = sw / 2.1f

                    paint.style = Paint.Style.FILL
                    paint.color = Color.WHITE
                    canvas.drawCircle(tx, ty, dr + size * 0.01f, paint)
                    paint.color = color
                    canvas.drawCircle(tx, ty, dr, paint)
                }
            }
        }

        // ── PREMIUM CENTER % COUNTER ──
        val centerR = size * 0.14f
        paint.style = Paint.Style.FILL
        paint.color = Color.WHITE
        paint.setShadowLayer(size * 0.01f, 0f, size * 0.005f, Color.parseColor("#15000000"))
        canvas.drawCircle(cx, cy, centerR, paint)
        paint.clearShadowLayer()

        val centerTextCol = when {
            overall >= 80 -> "#0F9D58"
            overall >= 55 -> "#1A73E8"
            overall >= 35 -> "#F9AB00"
            else -> "#EA4335"
        }
        
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(centerTextCol)
            textSize = centerR * 0.85f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        }
        
        val textY = cy - (textPaint.descent() + textPaint.ascent()) / 2
        canvas.drawText("$overall%", cx, textY, textPaint)

        return bitmap
    }
}

