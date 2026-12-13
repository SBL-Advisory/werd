package com.sbladvisory.werd.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WerdWidgetsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WerdWidgets")

    /** Stores what the widgets show (JSON, or null to clear) and redraws them. */
    Function("setSnapshot") { json: String? ->
      val context = appContext.reactContext ?: return@Function
      SnapshotStore.write(context, json)
      WidgetUpdater.updateAll(context)
    }

    /** Asks the launcher to place the wide prayer widget; false if it cannot. */
    Function("requestPinPrayerWidget") {
      val context = appContext.reactContext ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val manager = AppWidgetManager.getInstance(context)
      if (!manager.isRequestPinAppWidgetSupported) return@Function false
      manager.requestPinAppWidget(ComponentName(context, PrayerWidgetWide::class.java), null, null)
    }
  }
}
