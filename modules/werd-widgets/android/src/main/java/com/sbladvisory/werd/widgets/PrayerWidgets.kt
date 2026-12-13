package com.sbladvisory.werd.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

/** All three sizes draw from the same snapshot; the updater redraws them together. */
abstract class PrayerWidgetBase : AppWidgetProvider() {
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

class PrayerWidgetSmall : PrayerWidgetBase()

class PrayerWidgetWide : PrayerWidgetBase()

class PrayerWidgetLarge : PrayerWidgetBase()
