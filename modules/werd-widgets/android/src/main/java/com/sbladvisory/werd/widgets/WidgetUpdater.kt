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
    for ((provider, size) in prayerProviders) {
      val ids = manager.getAppWidgetIds(ComponentName(context, provider))
      if (ids.isEmpty()) continue
      prayerPlaced = true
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
    // Minute redraws only while a prayer widget has a countdown to show: a
    // widget asking to open the app has nothing that changes each minute.
    val countdown = prayerPlaced && snapshot?.let { WidgetLogic.stateAt(it, now) } != null
    val nextChange =
      listOfNotNull(
          if (prayerPlaced) snapshot?.let { WidgetLogic.nextChange(it, now) } else null,
          if (azkarPlaced) azkar?.let { AzkarLogic.nextChange(it, now) } else null,
        )
        .minOrNull()
    scheduleNext(context, nextChange, now, exact, minuteTicks = exact && countdown)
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
   * The next redraw. A non-waking alarm: while the screen is off nothing is
   * shown, so the alarm waits and fires as soon as the phone wakes. With a
   * countdown in minute text, that is each minute. Otherwise only when what
   * a widget shows changes: exactly where allowed, else within
   * [FALLBACK_WINDOW_MS] (a plain inexact alarm may come an hour late; the
   * prayer countdown then runs on Android's chronometer).
   */
  private fun scheduleNext(context: Context, nextChange: Long?, now: Long, exact: Boolean, minuteTicks: Boolean) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    val pending = tickIntent(context)
    val at = if (minuteTicks) WidgetLogic.nextMinute(now) else nextChange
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
    alarms.setWindow(AlarmManager.RTC, nextChange ?: at, FALLBACK_WINDOW_MS, pending)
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
