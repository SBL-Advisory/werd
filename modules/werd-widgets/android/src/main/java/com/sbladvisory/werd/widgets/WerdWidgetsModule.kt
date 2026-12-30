package com.sbladvisory.werd.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WerdWidgetsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WerdWidgets")

    /** Stores what the prayer widgets show (JSON, or null to clear) and redraws them. */
    Function("setSnapshot") { json: String? ->
      val context = appContext.reactContext ?: return@Function
      SnapshotStore.write(context, json)
      WidgetUpdater.updateAll(context)
    }

    /** Stores what the azkar widgets show (JSON, or null to clear) and redraws them. */
    Function("setAzkarSnapshot") { json: String? ->
      val context = appContext.reactContext ?: return@Function
      SnapshotStore.writeAzkar(context, json)
      WidgetUpdater.updateAll(context)
    }

    /** Keeps the times (milliseconds) of the alerts the app has just planned, to look after them. */
    Function("setAlerts") { times: List<Double> ->
      val context = appContext.reactContext ?: return@Function
      AlertAlarms.remember(context, WidgetUpdater.canTickEachMinute(context))
      if (AlertAlarms.store(context, times.map { it.toLong() })) WidgetUpdater.updateAll(context)
    }

    /** Asks the launcher to place a widget ("prayer" or "azkar" in the wide size, or "prayerRow"); false if it cannot. */
    Function("requestPinWidget") { kind: String ->
      val context = appContext.reactContext ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val provider =
        when (kind) {
          "prayer" -> PrayerWidgetWide::class.java
          "prayerRow" -> PrayerWidgetRow::class.java
          "azkar" -> AzkarWidgetWide::class.java
          else -> return@Function false
        }
      // No manager on a device without home screen widgets, such as a Chromebook.
      val manager: AppWidgetManager = AppWidgetManager.getInstance(context) ?: return@Function false
      if (!manager.isRequestPinAppWidgetSupported) return@Function false
      manager.requestPinAppWidget(ComponentName(context, provider), null, null)
    }
  }
}
