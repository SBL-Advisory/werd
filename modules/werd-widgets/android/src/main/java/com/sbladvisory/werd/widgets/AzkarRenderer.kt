package com.sbladvisory.werd.widgets

import android.content.Context
import android.view.View
import android.widget.RemoteViews

enum class AzkarSize(val layout: Int) {
  SMALL(R.layout.werd_azkar_small),
  WIDE(R.layout.werd_azkar_wide),
}

private data class AzkarCell(val cell: Int, val name: Int, val count: Int)

private val AZKAR_CELLS =
  listOf(
    AzkarCell(R.id.werd_a_cell_0, R.id.werd_a_cell_name_0, R.id.werd_a_cell_count_0),
    AzkarCell(R.id.werd_a_cell_1, R.id.werd_a_cell_name_1, R.id.werd_a_cell_count_1),
    AzkarCell(R.id.werd_a_cell_2, R.id.werd_a_cell_name_2, R.id.werd_a_cell_count_2),
    AzkarCell(R.id.werd_a_cell_3, R.id.werd_a_cell_name_3, R.id.werd_a_cell_count_3),
  )

/** Request codes for the links; the prayer widgets use 0. */
private const val AZKAR_TAB_REQUEST = 100
private const val AZKAR_SUGGESTED_REQUEST = 101
/** The cells' links take the codes from here on, one each. */
private const val AZKAR_LIST_REQUEST = 110

/**
 * The azkar widgets: the list the time of day calls for and today's progress
 * through it. Only list names and counts are shown, never azkar text.
 */
object AzkarRenderer {
  fun render(context: Context, size: AzkarSize, snapshot: AzkarSnapshot?, now: Long): RemoteViews {
    val views = RemoteViews(context.packageName, size.layout)
    val paint = WidgetPaint(context, snapshot?.theme)
    val onCard = size == AzkarSize.SMALL
    paint.surface(views, R.id.werd_a_root, if (onCard) Surface.ACCENT else Surface.CARD)
    views.setInt(
      R.id.werd_a_root,
      "setLayoutDirection",
      if (snapshot?.rtl ?: isRtl(context)) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR,
    )

    val state = snapshot?.let { AzkarLogic.stateAt(it, now) }
    if (snapshot == null || state == null || state.lists.isEmpty()) {
      views.setOnClickPendingIntent(R.id.werd_a_root, openLink(context, "werd:///azkar", AZKAR_TAB_REQUEST))
      views.setViewVisibility(R.id.werd_a_content, View.GONE)
      views.setViewVisibility(R.id.werd_a_message, View.VISIBLE)
      views.setTextViewText(R.id.werd_a_message, context.getString(R.string.werd_azkar_open))
      paint.text(views, R.id.werd_a_message) { if (onCard) it.onAccent else it.ink }
      return views
    }
    views.setViewVisibility(R.id.werd_a_content, View.VISIBLE)
    views.setViewVisibility(R.id.werd_a_message, View.GONE)
    views.setOnClickPendingIntent(R.id.werd_a_root, open(context, state.suggested?.list))

    val labels = snapshot.labels
    val suggested = state.suggested
    val title = state.title ?: labels.choose
    val progress =
      if (suggested != null) suggested.progress
      else state.listsDone * 1000 / state.lists.size
    views.setTextViewText(R.id.werd_a_title, title)
    paint.text(views, R.id.werd_a_title) { if (onCard) it.onAccent else it.accent }
    views.setProgressBar(R.id.werd_a_progress, 1000, progress, false)

    when (size) {
      AzkarSize.SMALL -> {
        // The count of the suggested list, large; with none, how many lists are done.
        if (suggested != null) {
          views.setViewVisibility(R.id.werd_a_count, View.VISIBLE)
          views.setTextViewText(
            R.id.werd_a_count,
            if (suggested.finished) labels.allDone else AzkarLogic.count(suggested.done, suggested.list.total),
          )
          paint.text(views, R.id.werd_a_count) { it.onAccent }
          views.setViewVisibility(R.id.werd_a_detail, View.GONE)
        } else {
          views.setViewVisibility(R.id.werd_a_count, View.GONE)
          views.setViewVisibility(R.id.werd_a_detail, View.VISIBLE)
          views.setTextViewText(R.id.werd_a_detail, AzkarLogic.fill(labels.listsDone, state.listsDone, state.lists.size))
          paint.text(views, R.id.werd_a_detail) { it.onAccent }
        }
      }
      AzkarSize.WIDE -> {
        val detail =
          when {
            suggested == null -> AzkarLogic.fill(labels.listsDone, state.listsDone, state.lists.size)
            suggested.finished -> labels.allDone
            else -> AzkarLogic.fill(labels.progress, suggested.done, suggested.list.total)
          }
        views.setTextViewText(R.id.werd_a_detail, detail)
        paint.text(views, R.id.werd_a_detail) { it.muted }
        cells(context, views, state, labels, paint)
      }
    }
    return views
  }

  private fun cells(context: Context, views: RemoteViews, state: AzkarState, labels: AzkarLabels, paint: WidgetPaint) {
    AZKAR_CELLS.forEachIndexed { i, (cell, name, count) ->
      val list = state.lists.getOrNull(i)
      if (list == null) {
        views.setViewVisibility(cell, View.INVISIBLE)
        return@forEachIndexed
      }
      views.setViewVisibility(cell, View.VISIBLE)
      views.setOnClickPendingIntent(cell, openList(context, list.list, i))
      val highlighted = list.list.id == state.suggested?.list?.id
      paint.surface(views, cell, if (highlighted) Surface.PILL else Surface.NONE)
      views.setTextViewText(name, list.list.name)
      paint.text(views, name) { if (highlighted) it.onAccent else it.ink }
      views.setTextViewText(count, if (list.finished) labels.allDone else AzkarLogic.count(list.done, list.list.total))
      paint.text(views, count) { if (highlighted) it.onAccent else if (list.finished) it.accent else it.muted }
    }
  }

  /** The suggested list, or the Azkar tab when nothing is suggested. */
  private fun open(context: Context, list: AzkarList?) =
    if (list == null) openLink(context, "werd:///azkar", AZKAR_TAB_REQUEST)
    else openLink(context, "werd:///azkar/${list.id}", AZKAR_SUGGESTED_REQUEST)

  private fun openList(context: Context, list: AzkarList, index: Int) =
    openLink(context, "werd:///azkar/${list.id}", AZKAR_LIST_REQUEST + index)
}
