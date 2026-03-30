package com.daywin.app

import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * DayWinJSBridge
 *
 * This class receives messages from the React DayWin app (JavaScript)
 * and passes them to the Kotlin icon manager.
 *
 * In React/JS side, call:
 *   window.DayWinBridge.updateProgress(JSON.stringify({ Personal: 65, Startup: 60, ... }))
 */
class DayWinJSBridge(private val iconManager: DayWinIconManager) {

    @JavascriptInterface
    fun updateProgress(jsonData: String) {
        val map = parseJson(jsonData)
        if (map != null) iconManager.updateIcon(map)
    }

    @JavascriptInterface
    fun updateProgressWithOverall(jsonData: String, overall: Int) {
        val map = parseJson(jsonData)
        if (map != null) iconManager.updateIcon(map, overall)
    }

    private fun parseJson(jsonData: String): Map<String, Int>? {
        return try {
            val json = JSONObject(jsonData)
            mapOf(
                "Personal"  to json.optInt("Personal",  0),
                "Startup"   to json.optInt("Startup",   0),
                "Career"    to json.optInt("Career",    0),
                "Education" to json.optInt("Education", 0),
                "Health"    to json.optInt("Health",    0),
                "Spiritual" to json.optInt("Spiritual", 0),
                "Mental"    to json.optInt("Mental",    0),
                "Learning"  to json.optInt("Learning",  0),
            )
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    @JavascriptInterface
    fun requestPinDynamicIcon() {
        try {
            iconManager.requestPinDynamicIcon()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    @JavascriptInterface
    fun log(message: String) {
        // For debugging from JS side
        android.util.Log.d("DayWinBridge", message)
    }
}
