package com.sbladvisory.werd.widgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build

/** Redraws every placed widget and sets the alarm for the next redraw. */
object WidgetUpdater {
  const val ACTION_TICK = "com.sbladvisory.werd.widgets.TICK"

  private val providers =
    listOf(
      PrayerWidgetSmall::class.java to WidgetSize.SMALL,
      PrayerWidgetWide::class.java to WidgetSize.WIDE,
      PrayerWidgetLarge::class.java to WidgetSize.LARGE,
    )

  fun updateAll(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    val snapshot = SnapshotStore.read(context)
    val now = System.currentTimeMillis()
    val minuteTicks = canTickEachMinute(context)
    // Minute redraws only while there is a countdown to show: a widget asking
    // to open the app has nothing that changes each minute.
    val live = snapshot?.let { WidgetLogic.stateAt(it, now) } != null
    var placed = false
    for ((provider, size) in providers) {
      val ids = manager.getAppWidgetIds(ComponentName(context, provider))
      if (ids.isEmpty()) continue
      placed = true
      val views = WidgetRenderer.render(context, size, snapshot, now, minuteTicks)
      manager.updateAppWidget(ids, views)
    }
    if (placed) scheduleNext(context, snapshot, now, minuteTicks && live) else cancel(context)
  }

  /**
   * Minute text needs an exact alarm each minute. Without exact alarms the
   * widget uses Android's chronometer, which ticks by itself.
   */
  fun canTickEachMinute(context: Context): Boolean {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return false
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
  }

  /**
   * The next redraw. A non-waking alarm: while the screen is off nothing is
   * shown, so the alarm waits and fires as soon as the phone wakes. With the
   * chronometer, a redraw is only needed when the focus changes; a window
   * alarm keeps that within [FALLBACK_WINDOW_MS] (a plain inexact alarm may
   * come an hour late).
   */
  private fun scheduleNext(context: Context, snapshot: Snapshot?, now: Long, minuteTicks: Boolean) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    val pending = tickIntent(context)
    if (minuteTicks) {
      try {
        alarms.setExact(AlarmManager.RTC, WidgetLogic.nextMinute(now), pending)
        return
      } catch (error: SecurityException) {
        // Exact alarms were turned off since the check: fall through.
      }
    }
    val at = snapshot?.let { WidgetLogic.nextChange(it, now) }
    if (at == null) {
      alarms.cancel(pending)
      return
    }
    alarms.setWindow(AlarmManager.RTC, at, FALLBACK_WINDOW_MS, pending)
  }

  private const val FALLBACK_WINDOW_MS = 10 * 60 * 1000L

  private fun cancel(context: Context) {
    context.getSystemService(AlarmManager::class.java)?.cancel(tickIntent(context))
  }

  private fun tickIntent(context: Context): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, WidgetTickReceiver::class.java).setAction(ACTION_TICK),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}
