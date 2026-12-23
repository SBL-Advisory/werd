package com.sbladvisory.werd.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

/** Every Werd widget draws from the stored snapshots; the updater redraws them all together. */
abstract class WerdWidgetBase : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    WidgetUpdater.updateAll(context)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    WidgetUpdater.updateAll(context)
  }

  override fun onDisabled(context: Context) {
    WidgetUpdater.updateAll(context)
  }
}

class PrayerWidgetSmall : WerdWidgetBase()

class PrayerWidgetWide : WerdWidgetBase()

class PrayerWidgetRow : WerdWidgetBase()

class PrayerWidgetLarge : WerdWidgetBase()

class AzkarWidgetSmall : WerdWidgetBase()

class AzkarWidgetWide : WerdWidgetBase()
