package com.sbladvisory.werd.widgets

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Redraws the widgets on its own alarm, and after a reboot, an update, a change of time or exact alarms being allowed. */
class WidgetTickReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    WidgetUpdater.updateAll(context)
  }
}
