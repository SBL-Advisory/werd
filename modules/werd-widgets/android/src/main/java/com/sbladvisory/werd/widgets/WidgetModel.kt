package com.sbladvisory.werd.widgets

import kotlin.math.ceil

/** What the app hands the widgets: see src/features/widgets/domain/snapshot.ts. */
data class Snapshot(
  val rtl: Boolean,
  val theme: String,
  val place: String,
  val labels: Labels,
  val days: List<Day>,
  /** "hijri", "gregorian", "both" or "none": which date the widgets show. */
  val dateDisplay: String = DATE_BOTH,
  val appearance: Appearance = GREEN,
)

data class Labels(
  val next: String,
  val until: String,
  val since: String,
  val lessThanMinute: String,
  val hourUnit: String,
  val minuteUnit: String,
  val passed: String,
  val now: String,
  val stale: String,
)

data class Day(
  val startsAt: Long,
  /** With the weekday. */
  val gregorian: String,
  /** Without the weekday, with a short month. */
  val gregorianShort: String = gregorian,
  val hijri: String?,
  val times: List<Time>,
)

data class Time(val prayer: String, val name: String, val at: Long, val time: String)

enum class Status { PASSED, NOW, NEXT, LATER }

/** A part of the six-part bar: how full it is, and whether its time has passed. */
data class SegmentFill(val fraction: Float, val dim: Boolean)

/** One prayer time as a widget row shows it. */
data class Row(val time: Time, val status: Status)

/**
 * The widget at one moment: either counting down to the next prayer, or, for
 * a while after a prayer begins, counting up from it.
 */
data class WidgetState(
  val today: Day,
  /** The day the rows belong to: the focused prayer's day. The date shown is this day's. */
  val focusDay: Day,
  /** The prayer to show large: the one that just began, or the next one. */
  val focus: Time,
  /** True while a prayer began less than [SINCE_MS] ago. */
  val began: Boolean,
  /** "in 1 h 24 min" or "began 12 min ago". */
  val countdown: String,
  /** The time the countdown runs to or from; the chronometer fallback uses it. */
  val countdownTarget: Long,
  /** How far the time from the previous prayer to the next has gone, 0 to 1000. */
  val progress: Int,
  /** The focused prayer's day, all six times. */
  val rows: List<Row>,
)

/** How long after a prayer begins the widget says so, before counting to the next. */
const val SINCE_MS = 30 * 60 * 1000L

/** How soon the bar may move again without exact alarms; Android adds up to 10 minutes. */
const val INEXACT_STEP_MS = 5 * 60 * 1000L

private const val SUNRISE = "sunrise"

const val DATE_HIJRI = "hijri"
const val DATE_GREGORIAN = "gregorian"
const val DATE_BOTH = "both"
const val DATE_NONE = "none"

/** The settings that show one date or none; anything else is read as both. */
private val ONE_DATE = setOf(DATE_HIJRI, DATE_GREGORIAN, DATE_NONE)

object WidgetLogic {
  /**
   * The state at [now], or null when the stored days have run out (the app
   * has not run for a week) and the widget should ask to open it.
   */
  fun stateAt(snapshot: Snapshot, now: Long): WidgetState? {
    val today = snapshot.days.lastOrNull { it.startsAt <= now } ?: return null
    val prayers = snapshot.days.flatMap { it.times }.filter { it.prayer != SUNRISE }.sortedBy { it.at }
    val next = prayers.firstOrNull { it.at > now } ?: return null
    val previous = prayers.lastOrNull { it.at <= now }
    val began = previous != null && now - previous.at < SINCE_MS
    val focus = if (began) previous!! else next
    val labels = snapshot.labels
    val countdown =
      if (began) {
        labels.since.replace("{d}", duration(minutesSince(previous!!.at, now), labels))
      } else {
        labels.until.replace("{d}", duration(minutesUntil(next.at, now), labels))
      }
    val progress =
      if (previous == null) 0
      else (((now - previous.at).toDouble() / (next.at - previous.at)) * 1000).toInt().coerceIn(0, 1000)
    val focusDay = snapshot.days.firstOrNull { day -> day.times.any { it.at == focus.at } } ?: today
    val rows =
      focusDay.times.map { time ->
        val status =
          when {
            began && time.at == focus.at -> Status.NOW
            time.at <= now -> Status.PASSED
            !began && time.at == next.at -> Status.NEXT
            else -> Status.LATER
          }
        Row(time, status)
      }
    return WidgetState(
      today = today,
      focusDay = focusDay,
      focus = focus,
      began = began,
      countdown = countdown,
      countdownTarget = if (began) previous!!.at else next.at,
      progress = progress,
      rows = rows,
    )
  }

  /** Rounded up, as the app does: 30 seconds left is "1 min". */
  fun minutesUntil(at: Long, now: Long): Long = ceil((at - now) / 60_000.0).toLong().coerceAtLeast(0)

  fun minutesSince(at: Long, now: Long): Long = ((now - at) / 60_000).coerceAtLeast(0)

  /** The app's short duration: "1 h 24 min", "24 min", or "less than a minute" at 0. */
  fun duration(minutes: Long, labels: Labels): String {
    if (minutes <= 0) return labels.lessThanMinute
    val hours = minutes / 60
    val rest = minutes % 60
    return if (hours > 0) "$hours ${labels.hourUnit} $rest ${labels.minuteUnit}" else "$rest ${labels.minuteUnit}"
  }

  /**
   * The next moment the widget must change without minute ticks: the next
   * prayer, the end of the "began" window, or midnight. Null when nothing is left.
   */
  fun nextChange(snapshot: Snapshot, now: Long): Long? {
    val prayerTimes = snapshot.days.flatMap { it.times }.filter { it.prayer != SUNRISE }.map { it.at }
    val candidates =
      prayerTimes.filter { it > now } +
        prayerTimes.map { it + SINCE_MS }.filter { it > now } +
        snapshot.days.map { it.startsAt }.filter { it > now } +
        snapshot.days.flatMap { it.times }.map { it.at }.filter { it > now }
    return candidates.minOrNull()
  }

  /**
   * The date line for a widget size, or null for none. The small widget has
   * room for one date: with both chosen it shows the Hijri one. Without a
   * Hijri date (an engine without the calendar) the Gregorian one stands in.
   * An unknown setting is read as both, the default.
   */
  fun dateText(day: Day, display: String, size: WidgetSize): String? {
    val gregorian = if (size == WidgetSize.LARGE) day.gregorian else day.gregorianShort
    val hijri = day.hijri
    return when (display) {
      DATE_NONE -> null
      DATE_HIJRI -> hijri ?: gregorian
      DATE_GREGORIAN -> gregorian
      else ->
        when {
          hijri == null -> gregorian
          size == WidgetSize.SMALL -> hijri
          else -> "$gregorian  |  $hijri"
        }
    }
  }

  /**
   * The large widget's date, on one line or two: with both dates chosen the
   * Hijri one goes on a second, quieter line.
   */
  fun dateLines(day: Day, display: String): Pair<String?, String?> =
    if (display !in ONE_DATE && day.hijri != null) day.gregorian to day.hijri
    else dateText(day, display, WidgetSize.LARGE) to null

  /**
   * The six-part bar over the six times of the day whose time is running: each
   * part covers its own time, from it until the time after it (Isha's, until
   * the next day's Fajr), and fills as that time goes by. Parts whose time has
   * ended are full and dim. After Isha the cells below show tomorrow, but the
   * bar stays on today until Fajr, with Isha filling.
   */
  fun segments(snapshot: Snapshot, now: Long): List<SegmentFill> {
    val all = snapshot.days.flatMap { it.times }.sortedBy { it.at }
    val day =
      snapshot.days.lastOrNull { d -> d.times.any { it.at <= now } } ?: snapshot.days.firstOrNull() ?: return emptyList()
    return day.times.map { time ->
      val end = all.firstOrNull { it.at > time.at }?.at
      when {
        now < time.at -> SegmentFill(0f, dim = false)
        end == null -> SegmentFill(1f, dim = false)
        now >= end -> SegmentFill(1f, dim = true)
        else -> SegmentFill((now - time.at).toFloat() / (end - time.at), dim = false)
      }
    }
  }

  /**
   * A time without its AM or PM, for the narrow cells of the wide widget:
   * "2:38 PM" gives "2:38". The order of the cells says which half of the day.
   */
  fun shortTime(time: String): String = CLOCK.find(time)?.value ?: time

  private val CLOCK = Regex("\\d{1,2}:\\d{2}")

  /** The start of the next whole minute, when the countdown text changes. */
  fun nextMinute(now: Long): Long = (now / 60_000 + 1) * 60_000

  /**
   * When to redraw next. With a [countdown] on show, each minute where exact
   * alarms are allowed. Where they are not, Android's chronometer ticks by
   * itself but the progress bar does not, so a redraw every few minutes moves
   * it. Never later than [nextChange]; null when nothing is left to change.
   */
  fun nextRedraw(now: Long, nextChange: Long?, countdown: Boolean, exact: Boolean): Long? {
    val tick = if (!countdown) null else if (exact) nextMinute(now) else now + INEXACT_STEP_MS
    return listOfNotNull(tick, nextChange).minOrNull()
  }
}
