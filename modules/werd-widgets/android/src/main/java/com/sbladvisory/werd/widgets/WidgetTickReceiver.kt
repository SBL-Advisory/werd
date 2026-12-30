package com.sbladvisory.werd.widgets

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Redraws the widgets on their own alarms, and after a reboot, an update, a
 * change of time or exact alarms being allowed. Also keeps the app's alerts
 * planned when exact alarms are allowed or turned off.
 */
class WidgetTickReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == WidgetUpdater.ACTION_BACKUP) WidgetUpdater.rememberBackup(context)
    WidgetUpdater.updateAll(context)
    AlertAlarms.follow(context, WidgetUpdater.canTickEachMinute(context))
  }
}
