package com.sbladvisory.werd.widgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.PowerManager
import android.widget.RemoteViews

/** Redraws every placed widget and sets the alarms for the next redraw. */
object WidgetUpdater {
  const val ACTION_TICK = "com.sbladvisory.werd.widgets.TICK"
  const val ACTION_BACKUP = "com.sbladvisory.werd.widgets.BACKUP"
  const val ACTION_GUARD = "com.sbladvisory.werd.widgets.GUARD"

  private const val BACKUP_KEY = "backupAt"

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
    // Nothing to draw on a device without home screen widgets, such as a
    // Chromebook: Android has no manager for them there.
    val manager: AppWidgetManager? = AppWidgetManager.getInstance(context)
    val now = System.currentTimeMillis()
    val exact = canTickEachMinute(context)
    val still = AlarmPlanner.still(rests(context), exact, Build.VERSION.SDK_INT)
    val prayerIds = prayerProviders.flatMap { (provider, size) -> placed(context, manager, provider).map { it to size } }
    val azkarIds = azkarProviders.flatMap { (provider, size) -> placed(context, manager, provider).map { it to size } }

    val snapshot = if (prayerIds.isEmpty()) null else SnapshotStore.read(context)
    // One by one: each placed widget is drawn for its own size.
    for ((id, size) in prayerIds) {
      manager?.updateAppWidget(id, bothWays(context, manager, id) { WidgetRenderer.render(context, size, snapshot, now, exact, it, still) })
    }
    val azkar = if (azkarIds.isEmpty()) null else SnapshotStore.readAzkar(context)
    for ((id, size) in azkarIds) {
      manager?.updateAppWidget(id, bothWays(context, manager, id) { AzkarRenderer.render(context, size, azkar, now, it) })
    }

    // Regular redraws only while a prayer widget has a countdown to show: the
    // one-row widget, or one asking to open the app, has nothing that changes
    // in between.
    val countdown =
      prayerIds.any { (_, size) -> size.countsDown } && snapshot?.let { WidgetLogic.stateAt(it, now) } != null
    val nextChange =
      listOfNotNull(
          snapshot?.let { WidgetLogic.nextChange(it, now, still) },
          azkar?.let { AzkarLogic.nextChange(it, now) },
        )
        .minOrNull()
    schedule(context, now, nextChange, countdown, exact, still)
  }

  private fun placed(context: Context, manager: AppWidgetManager?, provider: Class<*>): List<Int> =
    manager?.getAppWidgetIds(ComponentName(context, provider))?.toList() ?: emptyList()

  /**
   * A widget drawn for the phone held upright and, where the launcher gives
   * it another size there, for the phone held sideways: the launcher shows
   * the one that fits.
   */
  private fun bothWays(context: Context, manager: AppWidgetManager, id: Int, draw: (WidgetBox) -> RemoteViews): RemoteViews {
    val options = manager.getAppWidgetOptions(id)
    val density = context.resources.displayMetrics.density
    fun box(width: String, height: String) =
      WidgetBox(options?.getInt(width) ?: 0, options?.getInt(height) ?: 0, density)
    // Upright a widget is at its narrowest and tallest, sideways at its widest and shortest.
    val upright = box(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
    val sideways = box(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)
    if (sideways == upright || sideways.width == 0 || sideways.height == 0) return draw(upright)
    return RemoteViews(draw(sideways), draw(upright))
  }

  /**
   * Minute text needs an exact alarm each minute. Without exact alarms the
   * widget uses Android's chronometer, which ticks by itself.
   */
  fun canTickEachMinute(context: Context): Boolean {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return false
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
  }

  /** The backup came: the next one keeps its distance. */
  fun rememberBackup(context: Context) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    prefs.edit().putLong(BACKUP_KEY, System.currentTimeMillis()).apply()
  }

  /** Whether the phone holds most alarms back: in Battery Saver, or left alone for long. */
  private fun rests(context: Context): Boolean {
    val power = context.getSystemService(PowerManager::class.java) ?: return false
    return power.isPowerSaveMode || power.isDeviceIdleMode
  }

  private fun schedule(
    context: Context,
    now: Long,
    nextChange: Long?,
    countdown: Boolean,
    exact: Boolean,
    still: Boolean,
  ) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    val plan =
      AlarmPlanner.plan(
        now,
        nextChange,
        countdown,
        exact,
        still,
        Build.VERSION.SDK_INT,
        alerts = AlertAlarms.planned(context),
        lastBackup = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong(BACKUP_KEY, 0),
      )
    try {
      alarms.put(plan.redraw, tickIntent(context, ACTION_TICK))
    } catch (error: SecurityException) {
      // Exact alarms were turned off since the check.
      schedule(context, now, nextChange, countdown, exact = false, still)
      return
    }
    alarms.put(plan.backup, tickIntent(context, ACTION_BACKUP))
    alarms.put(plan.guard, tickIntent(context, ACTION_GUARD))
  }

  private fun tickIntent(context: Context, action: String): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, WidgetTickReceiver::class.java).setAction(action),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}
