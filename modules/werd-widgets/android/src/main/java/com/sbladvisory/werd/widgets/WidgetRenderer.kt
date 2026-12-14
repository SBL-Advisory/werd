package com.sbladvisory.werd.widgets

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews

enum class WidgetSize(val layout: Int) {
  SMALL(R.layout.werd_widget_small),
  WIDE(R.layout.werd_widget_wide),
  LARGE(R.layout.werd_widget_large),
}

/** The app's colours: src/theme/colors.ts. */
internal class Palette(
  val ink: Int,
  val muted: Int,
  val accent: Int,
  val onAccent: Int,
  val gold: Int,
)

internal val LIGHT =
  Palette(
    ink = Color.parseColor("#0E2A22"),
    muted = Color.parseColor("#4F6159"),
    accent = Color.parseColor("#0F5B45"),
    onAccent = Color.WHITE,
    gold = Color.parseColor("#A9823A"),
  )

internal val DARK =
  Palette(
    ink = Color.parseColor("#E8F1EC"),
    muted = Color.parseColor("#9DB3A8"),
    accent = Color.parseColor("#4DB38A"),
    onAccent = Color.parseColor("#06140F"),
    gold = Color.parseColor("#D2B06A"),
  )

/** The shapes behind a widget or a cell, in light, dark and following the phone. */
internal enum class Surface(val light: Int, val dark: Int, val system: Int) {
  CARD(R.drawable.werd_widget_bg_light, R.drawable.werd_widget_bg_dark, R.drawable.werd_widget_bg),
  ACCENT(R.drawable.werd_widget_accent_light, R.drawable.werd_widget_accent_dark, R.drawable.werd_widget_accent),
  PILL(R.drawable.werd_widget_pill_light, R.drawable.werd_widget_pill_dark, R.drawable.werd_widget_pill),
  NONE(R.drawable.werd_widget_none, R.drawable.werd_widget_none, R.drawable.werd_widget_none),
}

/**
 * Sets the colours of a widget. With the app on a fixed theme they are fixed.
 * Following the phone, they are given as light and dark pairs (Android 12 and
 * later) and night-qualified shapes, so the launcher switches them the moment
 * dark mode does, without waiting for the next redraw.
 */
internal class WidgetPaint(context: Context, theme: String?) {
  // Before Android 12 text colours cannot follow dark mode by themselves, so
  // the shapes must not either: both stay as drawn until the next redraw.
  private val follows = theme != "light" && theme != "dark" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
  private val current = widgetPalette(context, theme)
  private val dark = current === DARK

  fun text(views: RemoteViews, id: Int, pick: (Palette) -> Int) {
    if (follows) {
      views.setColorInt(id, "setTextColor", pick(LIGHT), pick(DARK))
    } else {
      views.setTextColor(id, pick(current))
    }
  }

  fun surface(views: RemoteViews, id: Int, surface: Surface) {
    val resource =
      when {
        follows -> surface.system
        dark -> surface.dark
        else -> surface.light
      }
    views.setInt(id, "setBackgroundResource", resource)
  }
}

private val CELLS =
  listOf(
    Triple(R.id.werd_w_cell_0, R.id.werd_w_cell_name_0, R.id.werd_w_cell_time_0),
    Triple(R.id.werd_w_cell_1, R.id.werd_w_cell_name_1, R.id.werd_w_cell_time_1),
    Triple(R.id.werd_w_cell_2, R.id.werd_w_cell_name_2, R.id.werd_w_cell_time_2),
    Triple(R.id.werd_w_cell_3, R.id.werd_w_cell_name_3, R.id.werd_w_cell_time_3),
    Triple(R.id.werd_w_cell_4, R.id.werd_w_cell_name_4, R.id.werd_w_cell_time_4),
    Triple(R.id.werd_w_cell_5, R.id.werd_w_cell_name_5, R.id.werd_w_cell_time_5),
  )

private val STATUSES =
  listOf(
    R.id.werd_w_cell_status_0,
    R.id.werd_w_cell_status_1,
    R.id.werd_w_cell_status_2,
    R.id.werd_w_cell_status_3,
    R.id.werd_w_cell_status_4,
    R.id.werd_w_cell_status_5,
  )

object WidgetRenderer {
  fun render(context: Context, size: WidgetSize, snapshot: Snapshot?, now: Long, minuteTicks: Boolean): RemoteViews {
    val views = RemoteViews(context.packageName, size.layout)
    views.setOnClickPendingIntent(R.id.werd_w_root, openApp(context))
    val paint = WidgetPaint(context, snapshot?.theme)
    val onCard = size == WidgetSize.SMALL
    paint.surface(views, R.id.werd_w_root, if (onCard) Surface.ACCENT else Surface.CARD)
    views.setInt(
      R.id.werd_w_root,
      "setLayoutDirection",
      if (snapshot?.rtl ?: isRtl(context)) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR,
    )

    val state = snapshot?.let { WidgetLogic.stateAt(it, now) }
    if (snapshot == null || state == null) {
      views.setViewVisibility(R.id.werd_w_content, View.GONE)
      views.setViewVisibility(R.id.werd_w_message, View.VISIBLE)
      views.setTextViewText(R.id.werd_w_message, snapshot?.labels?.stale ?: context.getString(R.string.werd_widget_open))
      paint.text(views, R.id.werd_w_message) { if (onCard) it.onAccent else it.ink }
      return views
    }
    views.setViewVisibility(R.id.werd_w_content, View.VISIBLE)
    views.setViewVisibility(R.id.werd_w_message, View.GONE)

    val strong: (Palette) -> Int = { if (onCard) it.onAccent else it.ink }
    val soft: (Palette) -> Int = { if (onCard) it.onAccent else it.muted }
    views.setTextViewText(R.id.werd_w_name, state.focus.name)
    paint.text(views, R.id.werd_w_name) { if (onCard) it.onAccent else it.accent }
    views.setTextViewText(R.id.werd_w_place, snapshot.place)
    paint.text(views, R.id.werd_w_place, soft)
    countdown(views, snapshot, state, now, minuteTicks, paint) { if (onCard) it.onAccent else it.gold }
    // The large widget lists the focused prayer's day (tomorrow's after Isha),
    // so its date is that day's. The others show today's.
    val dateDay = if (size == WidgetSize.LARGE) state.focusDay else state.today
    val date = WidgetLogic.dateText(dateDay, snapshot.dateDisplay, size)
    if (date == null) {
      views.setViewVisibility(R.id.werd_w_date, View.GONE)
    } else {
      views.setViewVisibility(R.id.werd_w_date, View.VISIBLE)
      views.setTextViewText(R.id.werd_w_date, date)
      paint.text(views, R.id.werd_w_date) {
        when (size) {
          WidgetSize.SMALL -> it.onAccent
          WidgetSize.WIDE -> it.muted
          WidgetSize.LARGE -> it.ink
        }
      }
    }

    when (size) {
      WidgetSize.SMALL -> {
        views.setTextViewText(R.id.werd_w_label, if (state.began) snapshot.labels.now else snapshot.labels.next)
        paint.text(views, R.id.werd_w_label, soft)
        views.setTextViewText(R.id.werd_w_time, state.focus.time)
        paint.text(views, R.id.werd_w_time, strong)
      }
      WidgetSize.WIDE -> {
        views.setProgressBar(R.id.werd_w_progress, 1000, state.progress, false)
        rows(views, state, snapshot.labels, paint, withStatus = false, minuteTicks = minuteTicks)
      }
      WidgetSize.LARGE -> {
        views.setProgressBar(R.id.werd_w_progress, 1000, state.progress, false)
        rows(views, state, snapshot.labels, paint, withStatus = true, minuteTicks = minuteTicks)
      }
    }
    return views
  }

  /**
   * Minute text when the widget is redrawn each minute. Otherwise Android's
   * chronometer, which ticks by itself (in the phone's own digits).
   */
  private fun countdown(
    views: RemoteViews,
    snapshot: Snapshot,
    state: WidgetState,
    now: Long,
    minuteTicks: Boolean,
    paint: WidgetPaint,
    color: (Palette) -> Int,
  ) {
    if (minuteTicks) {
      views.setViewVisibility(R.id.werd_w_countdown, View.VISIBLE)
      views.setViewVisibility(R.id.werd_w_chrono, View.GONE)
      views.setTextViewText(R.id.werd_w_countdown, state.countdown)
      paint.text(views, R.id.werd_w_countdown, color)
      return
    }
    views.setViewVisibility(R.id.werd_w_countdown, View.GONE)
    views.setViewVisibility(R.id.werd_w_chrono, View.VISIBLE)
    val base = SystemClock.elapsedRealtime() + (state.countdownTarget - now)
    val template = if (state.began) snapshot.labels.since else snapshot.labels.until
    views.setChronometer(R.id.werd_w_chrono, base, template.replace("{d}", "%s"), true)
    views.setChronometerCountDown(R.id.werd_w_chrono, !state.began)
    paint.text(views, R.id.werd_w_chrono, color)
  }

  private fun rows(
    views: RemoteViews,
    state: WidgetState,
    labels: Labels,
    paint: WidgetPaint,
    withStatus: Boolean,
    minuteTicks: Boolean,
  ) {
    CELLS.forEachIndexed { i, (cell, name, time) ->
      val row = state.rows.getOrNull(i)
      if (row == null) {
        views.setViewVisibility(cell, View.INVISIBLE)
        return@forEachIndexed
      }
      views.setViewVisibility(cell, View.VISIBLE)
      val highlighted = row.status == Status.NEXT || row.status == Status.NOW
      paint.surface(views, cell, if (highlighted) Surface.PILL else Surface.NONE)
      val passed = row.status == Status.PASSED
      val text: (Palette) -> Int = { if (highlighted) it.onAccent else if (passed) it.muted else it.ink }
      views.setTextViewText(name, row.time.name)
      paint.text(views, name, text)
      views.setTextViewText(time, row.time.time)
      paint.text(views, time, text)
      if (withStatus) {
        val status = STATUSES[i]
        // Without minute redraws a time left would go stale: the chronometer
        // above counts down to the next prayer instead.
        val statusText =
          when {
            minuteTicks -> row.text
            row.status == Status.NEXT -> labels.next
            row.status == Status.LATER -> ""
            else -> row.text
          }
        views.setTextViewText(status, statusText)
        paint.text(views, status) { if (highlighted) it.onAccent else it.muted }
      }
    }
  }

  /** Opens the prayer times. */
  private fun openApp(context: Context): PendingIntent = openLink(context, "werd:///prayer", 0)
}

/** The theme the app chose, or the phone's when it follows the system. */
internal fun widgetPalette(context: Context, theme: String?): Palette {
  val night =
    (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
  return when (theme) {
    "dark" -> DARK
    "light" -> LIGHT
    else -> if (night) DARK else LIGHT
  }
}

internal fun isRtl(context: Context): Boolean =
  context.resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL

/** Opens a screen of the app. Each link needs its own [requestCode]. */
internal fun openLink(context: Context, link: String, requestCode: Int): PendingIntent {
  val intent =
    Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
  return PendingIntent.getActivity(
    context,
    requestCode,
    intent,
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )
}
