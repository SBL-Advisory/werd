package com.sbladvisory.werd.widgets

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.text.SpannableString
import android.text.Spanned
import android.text.style.StyleSpan
import android.view.View
import android.widget.RemoteViews

/** The prayer widgets. [countsDown]: it shows a countdown and progress, which change by the minute. */
enum class WidgetSize(val layout: Int, val countsDown: Boolean = true) {
  SMALL(R.layout.werd_widget_small),
  WIDE(R.layout.werd_widget_wide),
  ROW(R.layout.werd_widget_row, countsDown = false),
  LARGE(R.layout.werd_widget_large),
}

/**
 * A placed widget's size in dp as the launcher reports it for a phone held
 * upright, 0 where it does not, and the screen's pixels per dp.
 */
data class WidgetBox(val width: Int, val height: Int, val density: Float) {
  /** [dp] in pixels. */
  fun px(dp: Float): Int = (dp * density).toInt().coerceAtLeast(1)

  /** The width in dp, or [fallback] when the launcher did not say. */
  fun widthOr(fallback: Int): Int = if (width > 0) width else fallback
}

/**
 * Sets the colours of a widget. With the app on a fixed theme they are fixed.
 * Following the phone, they are given as light and dark pairs (Android 12 and
 * later), so the launcher switches them the moment dark mode does, without
 * waiting for the next redraw. Shapes and drawings are white pictures tinted
 * here, which is what lets one layout wear any colour.
 */
internal class WidgetPaint(context: Context, theme: String?, val look: Appearance) {
  // Before Android 12 colours cannot follow dark mode by themselves: they
  // stay as drawn until the next redraw.
  private val follows = theme != "light" && theme != "dark" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
  private val current = if (isDark(context, theme)) look.dark else look.light

  fun text(views: RemoteViews, id: Int, pick: (Tones) -> Int) {
    if (follows) {
      views.setColorInt(id, "setTextColor", pick(look.light), pick(look.dark))
    } else {
      views.setTextColor(id, pick(current))
    }
  }

  /** Colours a white shape, icon or progress drawing. */
  fun tint(views: RemoteViews, id: Int, pick: (Tones) -> Int) {
    if (follows) {
      views.setColorInt(id, "setColorFilter", pick(look.light), pick(look.dark))
    } else {
      views.setInt(id, "setColorFilter", pick(current))
    }
  }

  /**
   * The widget's own background, which fades with the chosen transparency.
   * Everything set into it stays solid.
   */
  fun ground(views: RemoteViews, id: Int, pick: (Tones) -> Int) {
    tint(views, id, pick)
    views.setInt(id, "setImageAlpha", look.backgroundAlpha)
  }
}

private class Cell(val cell: Int, val background: Int, val name: Int, val time: Int)

private val CELLS =
  listOf(
    Cell(R.id.werd_w_cell_0, R.id.werd_w_cell_bg_0, R.id.werd_w_cell_name_0, R.id.werd_w_cell_time_0),
    Cell(R.id.werd_w_cell_1, R.id.werd_w_cell_bg_1, R.id.werd_w_cell_name_1, R.id.werd_w_cell_time_1),
    Cell(R.id.werd_w_cell_2, R.id.werd_w_cell_bg_2, R.id.werd_w_cell_name_2, R.id.werd_w_cell_time_2),
    Cell(R.id.werd_w_cell_3, R.id.werd_w_cell_bg_3, R.id.werd_w_cell_name_3, R.id.werd_w_cell_time_3),
    Cell(R.id.werd_w_cell_4, R.id.werd_w_cell_bg_4, R.id.werd_w_cell_name_4, R.id.werd_w_cell_time_4),
    Cell(R.id.werd_w_cell_5, R.id.werd_w_cell_bg_5, R.id.werd_w_cell_name_5, R.id.werd_w_cell_time_5),
  )

/** What holds each cell's name and time in the one-row widget, for the space around them. */
private val CELL_BOXES =
  listOf(
    R.id.werd_w_cell_box_0,
    R.id.werd_w_cell_box_1,
    R.id.werd_w_cell_box_2,
    R.id.werd_w_cell_box_3,
    R.id.werd_w_cell_box_4,
    R.id.werd_w_cell_box_5,
  )

/** The large widget's mark at the start of each row. */
private val GLYPHS =
  listOf(
    R.id.werd_w_cell_glyph_0,
    R.id.werd_w_cell_glyph_1,
    R.id.werd_w_cell_glyph_2,
    R.id.werd_w_cell_glyph_3,
    R.id.werd_w_cell_glyph_4,
    R.id.werd_w_cell_glyph_5,
  )

/** Padding at the sides of each layout's content, in dp: the drawings are sized to what is left. */
private const val SMALL_SIDES = 28
private const val WIDE_SIDES = 32
private const val LARGE_SIDES = 60

object WidgetRenderer {
  fun render(
    context: Context,
    size: WidgetSize,
    snapshot: Snapshot?,
    now: Long,
    minuteTicks: Boolean,
    box: WidgetBox,
  ): RemoteViews {
    val views = RemoteViews(context.packageName, size.layout)
    views.setOnClickPendingIntent(R.id.werd_w_root, openApp(context))
    val paint = WidgetPaint(context, snapshot?.theme, snapshot?.appearance ?: DEFAULT_APPEARANCE)
    val rtl = snapshot?.rtl ?: isRtl(context)
    // The small widget stands on the accent, until that is too clear: then on the card, like the others.
    val onAccent = size == WidgetSize.SMALL && !paint.look.clear
    val strong: (Tones) -> Int = { if (onAccent) it.onAccent else it.ink }
    val soft: (Tones) -> Int = { if (onAccent) it.onAccentMuted else it.muted }
    val bright: (Tones) -> Int = { if (onAccent) it.onAccent else it.accent }

    paint.ground(views, R.id.werd_w_bg) { if (onAccent) it.accent else it.card }
    if (size != WidgetSize.SMALL) paint.ground(views, R.id.werd_w_outline) { it.border }
    views.setInt(
      R.id.werd_w_root,
      "setLayoutDirection",
      if (rtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR,
    )

    val state = snapshot?.let { WidgetLogic.stateAt(it, now) }
    if (snapshot == null || state == null) {
      views.setViewVisibility(R.id.werd_w_content, View.GONE)
      views.setViewVisibility(R.id.werd_w_message, View.VISIBLE)
      views.setTextViewText(R.id.werd_w_message, snapshot?.labels?.stale ?: context.getString(R.string.werd_widget_open))
      paint.text(views, R.id.werd_w_message, strong)
      return views
    }
    views.setViewVisibility(R.id.werd_w_content, View.VISIBLE)
    views.setViewVisibility(R.id.werd_w_message, View.GONE)

    val labels = snapshot.labels
    // The one-row widget names the focused prayer only by highlighting its cell.
    if (size != WidgetSize.ROW) {
      views.setTextViewText(R.id.werd_w_label, if (state.began) labels.now else labels.next)
      views.setTextViewText(R.id.werd_w_name, state.focus.name)
      views.setTextViewText(R.id.werd_w_time, state.focus.time)
    }

    when (size) {
      WidgetSize.SMALL -> {
        paint.text(views, R.id.werd_w_label, soft)
        paint.text(views, R.id.werd_w_name, bright)
        paint.text(views, R.id.werd_w_time, strong)
        paint.tint(views, R.id.werd_w_mark, bright)
        countdown(views, snapshot, state, now, minuteTicks, paint, strong)
        show(views, R.id.werd_w_bar, WidgetFit.smallShowsBar(box.height))
        bar(views, state, box.widthOr(160) - SMALL_SIDES, box, rtl, paint) {
          if (onAccent) it.onAccentProgress else it.progress
        }
        // One line for the date and the place; the place gives way first.
        val date = WidgetLogic.dateText(state.today, snapshot.dateDisplay, size)
        val line = listOfNotNull(date, snapshot.place.takeIf { it.isNotEmpty() }).joinToString(" · ")
        show(views, R.id.werd_w_date, line.isNotEmpty() && WidgetFit.smallShowsDate(box.height))
        views.setTextViewText(R.id.werd_w_date, line)
        paint.text(views, R.id.werd_w_date, soft)
      }
      WidgetSize.WIDE -> {
        paint.text(views, R.id.werd_w_label) { it.muted }
        paint.text(views, R.id.werd_w_name) { it.accent }
        paint.text(views, R.id.werd_w_time) { it.ink }
        paint.tint(views, R.id.werd_w_pill_bg) { it.soft }
        countdown(views, snapshot, state, now, minuteTicks, paint) { it.accent }
        bar(views, state, box.widthOr(330) - WIDE_SIDES, box, rtl, paint) { it.progress }
        cells(views, state, paint)
        show(views, R.id.werd_w_footer, WidgetFit.wideShowsFooter(box.height))
        val date = WidgetLogic.dateText(state.today, snapshot.dateDisplay, size)
        views.setTextViewText(R.id.werd_w_date, date ?: "")
        paint.text(views, R.id.werd_w_date) { it.muted }
        place(views, snapshot, paint)
      }
      WidgetSize.ROW -> {
        cells(views, state, paint)
        // Set every time: the launcher may draw into the views of the last redraw.
        val space = if (WidgetFit.rowPadsCells(box.height)) box.px(5f) else 0
        CELL_BOXES.forEach { views.setViewPadding(it, 0, space, 0, space) }
        // Only a colour marks the next prayer here, so a screen reader is told in words.
        state.rows.forEachIndexed { i, row ->
          val mark =
            when (row.status) {
              Status.NOW -> labels.now
              Status.NEXT -> labels.next
              else -> null
            }
          CELLS.getOrNull(i)?.let {
            views.setContentDescription(it.cell, listOfNotNull(mark, row.time.name, row.time.time).joinToString(" "))
          }
        }
      }
      WidgetSize.LARGE -> {
        paint.tint(views, R.id.werd_w_panel_bg) { it.accent }
        paint.text(views, R.id.werd_w_label) { it.onAccentMuted }
        paint.text(views, R.id.werd_w_name) { it.onAccent }
        paint.text(views, R.id.werd_w_time) { it.onAccent }
        countdown(views, snapshot, state, now, minuteTicks, paint) { it.onAccent }
        bar(views, state, box.widthOr(330) - LARGE_SIDES, box, rtl, paint) { it.onAccentProgress }
        rows(views, state, labels, paint)
        // The rows are the focused prayer's day (tomorrow's after Isha), so
        // the date is that day's. The other sizes show today's.
        val (first, second) = WidgetLogic.dateLines(state.focusDay, snapshot.dateDisplay)
        show(views, R.id.werd_w_header, WidgetFit.largeShowsHeader(box.height))
        views.setTextViewText(R.id.werd_w_date, first ?: "")
        paint.text(views, R.id.werd_w_date) { it.ink }
        show(views, R.id.werd_w_date2, second != null)
        views.setTextViewText(R.id.werd_w_date2, second ?: "")
        paint.text(views, R.id.werd_w_date2) { it.muted }
        place(views, snapshot, paint)
      }
    }
    return views
  }

  /**
   * One line in every size: how far the time from the previous prayer to the
   * next has gone. [width] is in dp.
   */
  private fun bar(
    views: RemoteViews,
    state: WidgetState,
    width: Int,
    box: WidgetBox,
    rtl: Boolean,
    paint: WidgetPaint,
    color: (Tones) -> Int,
  ) {
    views.setImageViewBitmap(
      R.id.werd_w_bar,
      Masks.bar(box.px(width.toFloat()), box.px(4f), state.progress / 1000f, rtl),
    )
    paint.tint(views, R.id.werd_w_bar, color)
  }

  private fun show(views: RemoteViews, id: Int, visible: Boolean) {
    views.setViewVisibility(id, if (visible) View.VISIBLE else View.GONE)
  }

  private fun place(views: RemoteViews, snapshot: Snapshot, paint: WidgetPaint) {
    show(views, R.id.werd_w_pin, snapshot.place.isNotEmpty())
    paint.tint(views, R.id.werd_w_pin) { it.muted }
    views.setTextViewText(R.id.werd_w_place, snapshot.place)
    paint.text(views, R.id.werd_w_place) { it.muted }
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
    color: (Tones) -> Int,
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

  /**
   * The times in a row, the next or current one on the accent. A cell with no
   * time (sunrise left out) is gone, so the others share its space.
   */
  private fun cells(views: RemoteViews, state: WidgetState, paint: WidgetPaint) {
    CELLS.forEachIndexed { i, cell ->
      val row = state.rows.getOrNull(i)
      if (row == null) {
        views.setViewVisibility(cell.cell, View.GONE)
        return@forEachIndexed
      }
      views.setViewVisibility(cell.cell, View.VISIBLE)
      val highlighted = row.status == Status.NEXT || row.status == Status.NOW
      views.setViewVisibility(cell.background, if (highlighted) View.VISIBLE else View.INVISIBLE)
      paint.tint(views, cell.background) { it.accent }
      val passed = row.status == Status.PASSED
      val text: (Tones) -> Int = { if (highlighted) it.onAccent else if (passed) it.muted else it.ink }
      views.setTextViewText(cell.name, row.time.name)
      paint.text(views, cell.name, text)
      views.setTextViewText(cell.time, WidgetLogic.shortTime(row.time.time))
      paint.text(views, cell.time, text)
    }
  }

  /**
   * The large widget's rows. A mark says where each stands: a tick for
   * passed, a dot for the next or current one, a ring for later.
   */
  private fun rows(views: RemoteViews, state: WidgetState, labels: Labels, paint: WidgetPaint) {
    CELLS.forEachIndexed { i, cell ->
      val row = state.rows.getOrNull(i)
      if (row == null) {
        views.setViewVisibility(cell.cell, View.GONE)
        return@forEachIndexed
      }
      views.setViewVisibility(cell.cell, View.VISIBLE)
      val highlighted = row.status == Status.NEXT || row.status == Status.NOW
      val passed = row.status == Status.PASSED
      views.setViewVisibility(cell.background, if (highlighted) View.VISIBLE else View.INVISIBLE)
      paint.tint(views, cell.background) { it.soft }
      val glyph = GLYPHS[i]
      views.setImageViewResource(
        glyph,
        when {
          passed -> R.drawable.werd_ic_check
          highlighted -> R.drawable.werd_ic_dot
          else -> R.drawable.werd_ic_ring
        },
      )
      paint.tint(views, glyph) { if (highlighted) it.accent else it.muted }
      // The mark has no words of its own: a screen reader is told what it means.
      views.setContentDescription(
        glyph,
        when (row.status) {
          Status.PASSED -> labels.passed
          Status.NOW -> labels.now
          Status.NEXT -> labels.next
          Status.LATER -> ""
        },
      )
      val text: (Tones) -> Int = { if (highlighted) it.accent else if (passed) it.muted else it.ink }
      views.setTextViewText(cell.name, if (highlighted) bold(row.time.name) else row.time.name)
      paint.text(views, cell.name, text)
      views.setTextViewText(cell.time, if (highlighted) bold(row.time.time) else row.time.time)
      paint.text(views, cell.time, text)
    }
  }

  /** Opens the prayer times. */
  private fun openApp(context: Context): PendingIntent = openLink(context, "werd:///prayer", 0)
}

internal fun bold(text: String): CharSequence =
  SpannableString(text).apply { setSpan(StyleSpan(Typeface.BOLD), 0, length, Spanned.SPAN_INCLUSIVE_INCLUSIVE) }

/** The theme the app chose, or the phone's when it follows the system. */
internal fun isDark(context: Context, theme: String?): Boolean {
  val night =
    (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
  return when (theme) {
    "dark" -> true
    "light" -> false
    else -> night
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
