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

  private val prayerProviders =
    listOf(
      PrayerWidgetSmall::class.java to WidgetSize.SMALL,
      PrayerWidgetWide::class.java to WidgetSize.WIDE,
      PrayerWidgetRow::class.java to WidgetSize.ROW,
      PrayerWidgetLarge::class.java to WidgetSize.LARGE,
    )

  private val azkarProviders =
    listOf(
      AzkarWidgetSmall::class.java to AzkarSize.SMALL,
      AzkarWidgetWide::class.java to AzkarSize.WIDE,
    )

  fun updateAll(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    val now = System.currentTimeMillis()
    val exact = canTickEachMinute(context)

    val snapshot = SnapshotStore.read(context)
    var prayerPlaced = false
    var countdownPlaced = false
    for ((provider, size) in prayerProviders) {
      val ids = manager.getAppWidgetIds(ComponentName(context, provider))
      if (ids.isEmpty()) continue
      prayerPlaced = true
      if (size.countsDown) countdownPlaced = true
      // One by one: each placed widget is drawn for its own size.
      for (id in ids) {
        manager.updateAppWidget(id, WidgetRenderer.render(context, size, snapshot, now, exact, box(context, manager, id)))
      }
    }

    val azkar = SnapshotStore.readAzkar(context)
    var azkarPlaced = false
    for ((provider, size) in azkarProviders) {
      val ids = manager.getAppWidgetIds(ComponentName(context, provider))
      if (ids.isEmpty()) continue
      azkarPlaced = true
      for (id in ids) {
        manager.updateAppWidget(id, AzkarRenderer.render(context, size, azkar, now, box(context, manager, id)))
      }
    }

    if (!prayerPlaced && !azkarPlaced) {
      cancel(context)
      return
    }
    // Regular redraws only while a prayer widget has a countdown to show: the
    // one-row widget, or one asking to open the app, has nothing that changes
    // in between.
    val countdown = countdownPlaced && snapshot?.let { WidgetLogic.stateAt(it, now) } != null
    val nextChange =
      listOfNotNull(
          if (prayerPlaced) snapshot?.let { WidgetLogic.nextChange(it, now) } else null,
          if (azkarPlaced) azkar?.let { AzkarLogic.nextChange(it, now) } else null,
        )
        .minOrNull()
    scheduleNext(context, WidgetLogic.nextRedraw(now, nextChange, countdown, exact), exact)
  }

  /** The size the launcher gives a placed widget on a phone held upright: its narrowest and tallest. */
  private fun box(context: Context, manager: AppWidgetManager, id: Int): WidgetBox {
    val options = manager.getAppWidgetOptions(id)
    return WidgetBox(
      width = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) ?: 0,
      height = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) ?: 0,
      density = context.resources.displayMetrics.density,
    )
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
   * The next redraw, at [at]. A non-waking alarm: while the screen is off
   * nothing is shown, so the alarm waits and fires as soon as the phone wakes.
   * Exactly where allowed, else within [FALLBACK_WINDOW_MS] (a plain inexact
   * alarm may come an hour late).
   */
  private fun scheduleNext(context: Context, at: Long?, exact: Boolean) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    val pending = tickIntent(context)
    if (at == null) {
      alarms.cancel(pending)
      return
    }
    if (exact) {
      try {
        alarms.setExact(AlarmManager.RTC, at, pending)
        return
      } catch (error: SecurityException) {
        // Exact alarms were turned off since the check: fall through.
      }
    }
    alarms.setWindow(AlarmManager.RTC, at, FALLBACK_WINDOW_MS, pending)
  }

  /** The shortest window Android honours. */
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
