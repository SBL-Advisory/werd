package com.sbladvisory.werd.widgets

/** What the app wrote for the azkar widgets: src/features/widgets/domain/azkar-snapshot.ts. */
data class AzkarSnapshot(
  val rtl: Boolean,
  val theme: String,
  val labels: AzkarLabels,
  val lists: List<AzkarList>,
  val dayStart: Long,
  val dayEnd: Long,
  val segments: List<Segment>,
  val segmentsUntil: Long,
  val appearance: Appearance = DEFAULT_APPEARANCE,
)

/** `{done}` and `{total}` mark the numbers. */
data class AzkarLabels(
  val choose: String,
  val allDone: String,
  val progress: String,
  val listsDone: String,
)

data class AzkarList(val id: String, val name: String, val done: Int, val total: Int)

/** From [from] until the next segment, [list] is suggested (null: nothing is). */
data class Segment(val from: Long, val list: String?, val title: String?)

data class AzkarListState(val list: AzkarList, val done: Int) {
  val finished: Boolean
    get() = list.total > 0 && done >= list.total

  /** Out of 1000, for the progress bar. */
  val progress: Int
    get() = if (list.total == 0) 0 else (done * 1000 / list.total).coerceIn(0, 1000)
}

data class AzkarState(
  /** The list the time of day calls for, or null. */
  val suggested: AzkarListState?,
  /** Its heading, such as "Time for the morning azkar". */
  val title: String?,
  val lists: List<AzkarListState>,
) {
  val listsDone: Int
    get() = lists.count { it.finished }
}

object AzkarLogic {
  /**
   * The state at [now]. The counts belong to the day the app wrote them on:
   * from midnight on, every list starts again at 0. Past the last segment
   * nothing is suggested until the app is opened again.
   */
  fun stateAt(snapshot: AzkarSnapshot, now: Long): AzkarState {
    val today = now >= snapshot.dayStart && now < snapshot.dayEnd
    val lists = snapshot.lists.map { AzkarListState(it, if (today) it.done else 0) }
    val segment =
      if (now >= snapshot.segmentsUntil) null else snapshot.segments.lastOrNull { it.from <= now }
    val suggested = segment?.list?.let { id -> lists.firstOrNull { it.list.id == id } }
    return AzkarState(suggested, if (suggested != null) segment?.title else null, lists)
  }

  /** When what the widget shows next changes on its own: a new suggestion or midnight. */
  fun nextChange(snapshot: AzkarSnapshot, now: Long): Long? =
    listOfNotNull(
        snapshot.segments.firstOrNull { it.from > now }?.from,
        snapshot.dayEnd.takeIf { it > now },
        snapshot.segmentsUntil.takeIf { it > now && snapshot.segments.isNotEmpty() },
      )
      .minOrNull()

  /** Such as "4/20", with 0-9 digits whatever the phone's language. */
  fun count(done: Int, total: Int): String = "$done/$total"

  fun fill(template: String, done: Int, total: Int): String =
    template.replace("{done}", done.toString()).replace("{total}", total.toString())
}
