package com.sbladvisory.werd.widgets

import android.content.Context
import android.graphics.Typeface
import android.view.View
import android.widget.RemoteViews

enum class AzkarSize(val layout: Int) {
  SMALL(R.layout.werd_azkar_small),
  WIDE(R.layout.werd_azkar_wide),
}

private class AzkarCell(val cell: Int, val background: Int, val name: Int, val count: Int, val check: Int, val bar: Int)

private val AZKAR_CELLS =
  listOf(
    AzkarCell(
      R.id.werd_a_cell_0,
      R.id.werd_a_cell_bg_0,
      R.id.werd_a_cell_name_0,
      R.id.werd_a_cell_count_0,
      R.id.werd_a_cell_check_0,
      R.id.werd_a_cell_bar_0,
    ),
    AzkarCell(
      R.id.werd_a_cell_1,
      R.id.werd_a_cell_bg_1,
      R.id.werd_a_cell_name_1,
      R.id.werd_a_cell_count_1,
      R.id.werd_a_cell_check_1,
      R.id.werd_a_cell_bar_1,
    ),
    AzkarCell(
      R.id.werd_a_cell_2,
      R.id.werd_a_cell_bg_2,
      R.id.werd_a_cell_name_2,
      R.id.werd_a_cell_count_2,
      R.id.werd_a_cell_check_2,
      R.id.werd_a_cell_bar_2,
    ),
    AzkarCell(
      R.id.werd_a_cell_3,
      R.id.werd_a_cell_bg_3,
      R.id.werd_a_cell_name_3,
      R.id.werd_a_cell_count_3,
      R.id.werd_a_cell_check_3,
      R.id.werd_a_cell_bar_3,
    ),
  )

/** Request codes for the links; the prayer widgets use 0. */
private const val AZKAR_TAB_REQUEST = 100
private const val AZKAR_SUGGESTED_REQUEST = 101
/** The cells' links take the codes from here on, one each. */
private const val AZKAR_LIST_REQUEST = 110

/** The ring of the small widget, in dp. */
private const val RING = 64f
private const val RING_STROKE = 6f
/** What the wide layout keeps clear around its tiles' bars: its own sides, then each tile's. */
private const val WIDE_SIDES = 23
private const val TILE_SIDES = 21

/**
 * The azkar widgets: the list the time of day calls for and today's progress
 * through it. Only list names and counts are shown, never azkar text.
 */
object AzkarRenderer {
  fun render(context: Context, size: AzkarSize, snapshot: AzkarSnapshot?, now: Long, box: WidgetBox): RemoteViews {
    val views = RemoteViews(context.packageName, size.layout)
    val paint = WidgetPaint(context, snapshot?.theme, snapshot?.appearance ?: DEFAULT_APPEARANCE)
    val rtl = snapshot?.rtl ?: isRtl(context)
    // The small widget stands on the accent, until that is too clear: then on the card, like the wide one.
    val onAccent: (Tones) -> Boolean = { size == AzkarSize.SMALL && paint.look.onAccent(it) }
    val strong: (Tones) -> Int = { if (onAccent(it)) it.onAccent else it.ink }
    val soft: (Tones) -> Int = { if (onAccent(it)) it.onAccentMuted else it.muted }
    val bright: (Tones) -> Int = { if (onAccent(it)) it.onAccent else it.accent }

    paint.ground(views, R.id.werd_a_bg) { if (onAccent(it)) it.accent else it.card }
    if (size == AzkarSize.WIDE) paint.ground(views, R.id.werd_a_outline) { it.border }
    views.setInt(
      R.id.werd_a_root,
      "setLayoutDirection",
      if (rtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR,
    )

    val state = snapshot?.let { AzkarLogic.stateAt(it, now) }
    if (snapshot == null || state == null || state.lists.isEmpty()) {
      views.setOnClickPendingIntent(R.id.werd_a_root, openLink(context, "werd:///azkar", AZKAR_TAB_REQUEST))
      views.setViewVisibility(R.id.werd_a_content, View.GONE)
      views.setViewVisibility(R.id.werd_a_message, View.VISIBLE)
      views.setTextViewText(R.id.werd_a_message, context.getString(R.string.werd_azkar_open))
      paint.text(views, R.id.werd_a_message, strong)
      return views
    }
    views.setViewVisibility(R.id.werd_a_content, View.VISIBLE)
    views.setViewVisibility(R.id.werd_a_message, View.GONE)
    views.setOnClickPendingIntent(R.id.werd_a_root, open(context, state.suggested?.list))

    val labels = snapshot.labels
    val suggested = state.suggested
    val measure = TextLines(context)
    val title = state.title ?: labels.choose
    views.setTextViewText(R.id.werd_a_title, title)
    val detail =
      when {
        suggested == null -> AzkarLogic.fill(labels.listsDone, state.listsDone, state.lists.size)
        suggested.finished -> labels.allDone
        else -> AzkarLogic.fill(labels.progress, suggested.done, suggested.list.total)
      }
    views.setTextViewText(R.id.werd_a_detail, detail)

    when (size) {
      AzkarSize.SMALL -> {
        paint.text(views, R.id.werd_a_title, strong)
        paint.text(views, R.id.werd_a_detail, soft)
        paint.tint(views, R.id.werd_a_mark, bright)
        // The ring holds the suggested list's count; with none, how many lists are done.
        val done = suggested?.done ?: state.listsDone
        val total = suggested?.list?.total ?: state.lists.size
        val finished = suggested?.finished ?: false
        val fraction = if (total == 0) 0f else done.toFloat() / total
        views.setImageViewBitmap(R.id.werd_a_ring, Masks.ring(box.px(RING), box.px(RING_STROKE).toFloat(), fraction))
        paint.tint(views, R.id.werd_a_ring) { if (onAccent(it)) it.onAccentProgress else it.progress }
        views.setViewVisibility(R.id.werd_a_count_box, if (finished) View.GONE else View.VISIBLE)
        views.setViewVisibility(R.id.werd_a_check, if (finished) View.VISIBLE else View.GONE)
        paint.tint(views, R.id.werd_a_check, bright)
        views.setTextViewText(R.id.werd_a_count, done.toString())
        paint.text(views, R.id.werd_a_count, strong)
        views.setTextViewText(R.id.werd_a_total, "/$total")
        paint.text(views, R.id.werd_a_total, soft)
        val fit =
          WidgetFit.azkarSmall(
            box.width,
            box.height,
            title = measure.words(title, 13f, Typeface.DEFAULT_BOLD),
            detail = measure.line(detail, 11f),
            count = measure.line(FitText.steady(done.toString()), 20f, Typeface.DEFAULT_BOLD),
            total = measure.line("/$total", 11f),
          )
        show(views, R.id.werd_a_ring_box, fit.ring)
        show(views, R.id.werd_a_detail, fit.detail)
        views.setSize(R.id.werd_a_title, fit.title)
        views.setSize(R.id.werd_a_detail, fit.detailSize)
        views.setSize(R.id.werd_a_count, fit.count)
        views.setSize(R.id.werd_a_total, fit.total)
      }
      AzkarSize.WIDE -> {
        paint.text(views, R.id.werd_a_title) { it.accent }
        paint.text(views, R.id.werd_a_detail) { it.muted }
        // The suggested list first: it is the last to lose its tile.
        val lists = state.lists.take(AZKAR_CELLS.size).sortedByDescending { it.list.id == suggested?.list?.id }
        val fit =
          WidgetFit.azkarWide(
            box.width,
            box.height,
            title = measure.line(title, 15f, Typeface.DEFAULT_BOLD),
            detail = measure.line(detail, 12f),
            names = lists.map { measure.words(it.list.name, 11f) },
            counts = lists.map { measure.line(AzkarLogic.count(it.done, it.list.total), 13f, Typeface.DEFAULT_BOLD) },
            done = measure.line(labels.allDone, 13f, Typeface.DEFAULT_BOLD),
          )
        show(views, R.id.werd_a_header, fit.title)
        show(views, R.id.werd_a_detail, fit.detail)
        views.setSize(R.id.werd_a_title, fit.titleSize)
        views.setSize(R.id.werd_a_detail, fit.detailSize)
        cells(context, views, state, lists.take(fit.tiles), fit, labels, paint, box, rtl)
      }
    }
    return views
  }

  private fun show(views: RemoteViews, id: Int, visible: Boolean) {
    views.setViewVisibility(id, if (visible) View.VISIBLE else View.GONE)
  }

  /**
   * A tile for each of [shown], in the order of the daily lists: the suggested
   * one on the accent, each with its own bar.
   */
  private fun cells(
    context: Context,
    views: RemoteViews,
    state: AzkarState,
    shown: List<AzkarListState>,
    fit: AzkarWideFit,
    labels: AzkarLabels,
    paint: WidgetPaint,
    box: WidgetBox,
    rtl: Boolean,
  ) {
    val barWidth = ((box.widthOr(330) - WIDE_SIDES) / shown.size - TILE_SIDES).coerceAtLeast(8)
    AZKAR_CELLS.forEachIndexed { i, cell ->
      val list = state.lists.getOrNull(i)
      show(views, cell.cell, list in shown)
      if (list == null || list !in shown) return@forEachIndexed
      views.setOnClickPendingIntent(cell.cell, openList(context, list.list, i))
      val highlighted = list.list.id == state.suggested?.list?.id
      val strong: (Tones) -> Int = { if (highlighted) it.onAccent else it.ink }
      val bright: (Tones) -> Int = { if (highlighted) it.onAccent else it.accent }
      paint.tint(views, cell.background) { if (highlighted) it.accent else it.tile }
      views.setTextViewText(cell.name, list.list.name)
      paint.text(views, cell.name, strong)
      views.setViewVisibility(cell.check, if (list.finished) View.VISIBLE else View.GONE)
      paint.tint(views, cell.check, bright)
      // In a narrow tile the tick stands alone, and a screen reader is told what it means.
      val words = !list.finished || fit.doneWords
      views.setViewVisibility(cell.count, if (words) View.VISIBLE else View.GONE)
      views.setContentDescription(cell.check, if (words) null else labels.allDone)
      views.setTextViewText(cell.count, if (list.finished) labels.allDone else AzkarLogic.count(list.done, list.list.total))
      paint.text(views, cell.count, if (list.finished) bright else strong)
      views.setSize(cell.name, fit.name)
      views.setSize(cell.count, fit.count)
      show(views, cell.bar, fit.bars)
      views.setImageViewBitmap(
        cell.bar,
        Masks.bar(box.px(barWidth.toFloat()), box.px(3f), list.progress / 1000f, rtl),
      )
      paint.tint(views, cell.bar) { if (highlighted) it.onAccentProgress else it.progress }
    }
  }

  /** The suggested list, or the Azkar tab when nothing is suggested. */
  private fun open(context: Context, list: AzkarList?) =
    if (list == null) openLink(context, "werd:///azkar", AZKAR_TAB_REQUEST)
    else openLink(context, "werd:///azkar/${list.id}", AZKAR_SUGGESTED_REQUEST)

  private fun openList(context: Context, list: AzkarList, index: Int) =
    openLink(context, "werd:///azkar/${list.id}", AZKAR_LIST_REQUEST + index)
}
