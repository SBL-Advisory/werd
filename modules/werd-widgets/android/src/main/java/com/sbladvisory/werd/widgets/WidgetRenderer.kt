package com.sbladvisory.werd.widgets

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews

enum class WidgetSize(val layout: Int) {
  SMALL(R.layout.werd_widget_small),
  WIDE(R.layout.werd_widget_wide),
  LARGE(R.layout.werd_widget_large),
}

/** The app's colours: src/theme/colors.ts. */
private class Palette(
  val ink: Int,
  val muted: Int,
  val accent: Int,
  val onAccent: Int,
  val gold: Int,
  val background: Int,
  val accentBackground: Int,
  val pill: Int,
)

private val LIGHT =
  Palette(
    ink = Color.parseColor("#0E2A22"),
    muted = Color.parseColor("#4F6159"),
    accent = Color.parseColor("#0F5B45"),
    onAccent = Color.WHITE,
    gold = Color.parseColor("#A9823A"),
    background = R.drawable.werd_widget_bg_light,
    accentBackground = R.drawable.werd_widget_accent_light,
    pill = R.drawable.werd_widget_pill_light,
  )

private val DARK =
  Palette(
    ink = Color.parseColor("#E8F1EC"),
    muted = Color.parseColor("#9DB3A8"),
    accent = Color.parseColor("#4DB38A"),
    onAccent = Color.parseColor("#06140F"),
    gold = Color.parseColor("#D2B06A"),
    background = R.drawable.werd_widget_bg_dark,
    accentBackground = R.drawable.werd_widget_accent_dark,
    pill = R.drawable.werd_widget_pill_dark,
  )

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
    val palette = palette(context, snapshot?.theme)
    val onCard = size == WidgetSize.SMALL
    views.setInt(R.id.werd_w_root, "setBackgroundResource", if (onCard) palette.accentBackground else palette.background)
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
      views.setTextColor(R.id.werd_w_message, if (onCard) palette.onAccent else palette.ink)
      return views
    }
    views.setViewVisibility(R.id.werd_w_content, View.VISIBLE)
    views.setViewVisibility(R.id.werd_w_message, View.GONE)

    val strong = if (onCard) palette.onAccent else palette.ink
    val soft = if (onCard) palette.onAccent else palette.muted
    views.setTextViewText(R.id.werd_w_name, state.focus.name)
    views.setTextColor(R.id.werd_w_name, if (onCard) palette.onAccent else palette.accent)
    views.setTextViewText(R.id.werd_w_place, snapshot.place)
    views.setTextColor(R.id.werd_w_place, soft)
    countdown(views, snapshot, state, now, minuteTicks, if (onCard) palette.onAccent else palette.gold)

    when (size) {
      WidgetSize.SMALL -> {
        views.setTextViewText(R.id.werd_w_label, if (state.began) snapshot.labels.now else snapshot.labels.next)
        views.setTextColor(R.id.werd_w_label, soft)
        views.setTextViewText(R.id.werd_w_time, state.focus.time)
        views.setTextColor(R.id.werd_w_time, strong)
      }
      WidgetSize.WIDE -> {
        views.setProgressBar(R.id.werd_w_progress, 1000, state.progress, false)
        rows(views, state, snapshot.labels, palette, withStatus = false, minuteTicks = minuteTicks)
      }
      WidgetSize.LARGE -> {
        val date = listOfNotNull(state.focusDay.gregorian, state.focusDay.hijri).joinToString("  |  ")
        views.setTextViewText(R.id.werd_w_date, date)
        views.setTextColor(R.id.werd_w_date, palette.ink)
        views.setProgressBar(R.id.werd_w_progress, 1000, state.progress, false)
        rows(views, state, snapshot.labels, palette, withStatus = true, minuteTicks = minuteTicks)
      }
    }
    return views
  }

  /**
   * Minute text when the widget is redrawn each minute. Otherwise Android's
   * chronometer, which ticks by itself (in the phone's own digits).
   */
  private fun countdown(views: RemoteViews, snapshot: Snapshot, state: WidgetState, now: Long, minuteTicks: Boolean, color: Int) {
    if (minuteTicks) {
      views.setViewVisibility(R.id.werd_w_countdown, View.VISIBLE)
      views.setViewVisibility(R.id.werd_w_chrono, View.GONE)
      views.setTextViewText(R.id.werd_w_countdown, state.countdown)
      views.setTextColor(R.id.werd_w_countdown, color)
      return
    }
    views.setViewVisibility(R.id.werd_w_countdown, View.GONE)
    views.setViewVisibility(R.id.werd_w_chrono, View.VISIBLE)
    val base = SystemClock.elapsedRealtime() + (state.countdownTarget - now)
    val template = if (state.began) snapshot.labels.since else snapshot.labels.until
    views.setChronometer(R.id.werd_w_chrono, base, template.replace("{d}", "%s"), true)
    views.setChronometerCountDown(R.id.werd_w_chrono, !state.began)
    views.setTextColor(R.id.werd_w_chrono, color)
  }

  private fun rows(
    views: RemoteViews,
    state: WidgetState,
    labels: Labels,
    palette: Palette,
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
      views.setInt(cell, "setBackgroundResource", if (highlighted) palette.pill else R.drawable.werd_widget_none)
      val passed = row.status == Status.PASSED
      val text = if (highlighted) palette.onAccent else if (passed) palette.muted else palette.ink
      views.setTextViewText(name, row.time.name)
      views.setTextColor(name, text)
      views.setTextViewText(time, row.time.time)
      views.setTextColor(time, text)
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
        views.setTextColor(status, if (highlighted) palette.onAccent else palette.muted)
      }
    }
  }

  private fun palette(context: Context, theme: String?): Palette {
    val night =
      (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    return when (theme) {
      "dark" -> DARK
      "light" -> LIGHT
      else -> if (night) DARK else LIGHT
    }
  }

  private fun isRtl(context: Context): Boolean =
    context.resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL

  /** Opens the prayer times. */
  private fun openApp(context: Context): PendingIntent {
    val intent =
      Intent(Intent.ACTION_VIEW, Uri.parse("werd:///prayer")).setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
}
