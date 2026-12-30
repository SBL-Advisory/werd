package com.sbladvisory.werd.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val MIN = 60_000L
private const val DAY = 24 * 60 * MIN

private val LABELS =
  Labels(
    next = "Next prayer",
    until = "in {d}",
    since = "began {d} ago",
    lessThanMinute = "less than a minute",
    hourUnit = "h",
    minuteUnit = "min",
    passed = "Passed",
    now = "Now",
    stale = "Open Werd",
  )

/** A day starting at [start] with the six times at fixed minutes after midnight. */
private fun day(start: Long): Day {
  val minutes =
    listOf("fajr" to 300, "sunrise" to 400, "dhuhr" to 720, "asr" to 900, "maghrib" to 1020, "isha" to 1100)
  return Day(
    startsAt = start,
    gregorian = "day ${start / DAY}",
    hijri = null,
    times = minutes.map { (prayer, m) -> Time(prayer, prayer.uppercase(), start + m * MIN, "$m") },
  )
}

private fun snapshot(days: Int = 3) = Snapshot(false, "system", "Cairo", LABELS, (0 until days).map { day(it * DAY) })

class WidgetLogicTest {
  @Test
  fun countsDownToTheNextPrayer() {
    val state = WidgetLogic.stateAt(snapshot(), 800 * MIN)!!
    assertEquals("asr", state.focus.prayer)
    assertFalse(state.began)
    assertEquals("in 1 h 40 min", state.countdown)
    assertEquals(Status.NEXT, state.rows[3].status)
    assertEquals(Status.PASSED, state.rows[2].status)
  }

  @Test
  fun roundsTheCountdownUpToTheMinute() {
    val state = WidgetLogic.stateAt(snapshot(), 900 * MIN - 30_000)!!
    assertEquals("in 1 min", state.countdown)
    assertEquals("less than a minute", WidgetLogic.duration(0, LABELS))
    assertEquals("2 h 0 min", WidgetLogic.duration(120, LABELS))
  }

  @Test
  fun saysWhenAPrayerBeganForHalfAnHour() {
    val state = WidgetLogic.stateAt(snapshot(), 1020 * MIN + 12 * MIN + 30_000)!!
    assertTrue(state.began)
    assertEquals("maghrib", state.focus.prayer)
    assertEquals("began 12 min ago", state.countdown)
    assertEquals(Status.NOW, state.rows[4].status)
    val later = WidgetLogic.stateAt(snapshot(), 1020 * MIN + 30 * MIN)!!
    assertFalse(later.began)
    assertEquals("isha", later.focus.prayer)
  }

  @Test
  fun sunriseIsNeverTheFocus() {
    val state = WidgetLogic.stateAt(snapshot(), 350 * MIN)!!
    assertEquals("dhuhr", state.focus.prayer)
    val after = WidgetLogic.stateAt(snapshot(), 410 * MIN)!!
    assertFalse(after.began)
    assertEquals("dhuhr", after.focus.prayer)
  }

  @Test
  fun afterIshaShowsTomorrowsFajrWithTomorrowsRows() {
    val now = 1200 * MIN
    val state = WidgetLogic.stateAt(snapshot(), now)!!
    assertEquals("fajr", state.focus.prayer)
    assertEquals(DAY + 300 * MIN, state.focus.at)
    assertEquals(DAY + 300 * MIN, state.rows[0].time.at)
    assertEquals("day 0", state.today.gregorian)
    // The rows are tomorrow's, so the date shown with them is tomorrow's too.
    assertEquals("day 1", state.focusDay.gregorian)
  }

  @Test
  fun progressRunsFromThePreviousPrayerToTheNext() {
    // Dhuhr 720, Asr 900: halfway at 810.
    assertEquals(500, WidgetLogic.stateAt(snapshot(), 810 * MIN)!!.progress)
  }

  @Test
  fun progressStartsAgainWhenAPrayerBegins() {
    // Maghrib (1020) began 10 minutes ago; Isha is at 1100.
    assertEquals(0, WidgetLogic.stateAt(snapshot(), 1020 * MIN)!!.progress)
    assertEquals(125, WidgetLogic.stateAt(snapshot(), 1030 * MIN)!!.progress)
  }

  @Test
  fun progressPassesSunriseWithoutStartingAgain() {
    // Fajr 300, Dhuhr 720: sunrise (400) is a time, not a prayer.
    assertEquals(500, WidgetLogic.stateAt(snapshot(), 510 * MIN)!!.progress)
  }

  @Test
  fun progressRunsThroughTheNightFromIshaToFajr() {
    // Isha 1100, tomorrow's Fajr at 300: 640 minutes. Half gone before
    // midnight, three quarters at 02:20.
    assertEquals(500, WidgetLogic.stateAt(snapshot(), 1420 * MIN)!!.progress)
    assertEquals(750, WidgetLogic.stateAt(snapshot(), DAY + 140 * MIN)!!.progress)
  }

  @Test
  fun progressIsEmptyBeforeTheFirstStoredPrayer() {
    assertEquals(0, WidgetLogic.stateAt(snapshot(), 100 * MIN)!!.progress)
  }

  @Test
  fun nothingWhenTheStoredDaysHaveRunOut() {
    assertNull(WidgetLogic.stateAt(snapshot(days = 1), 1200 * MIN))
    assertNull(WidgetLogic.stateAt(snapshot(), -5 * MIN))
  }

  @Test
  fun aStillWidgetNamesTheNextPrayerAndCountsNothing() {
    // 10 minutes into Maghrib: it could not stop saying "now" on time.
    val now = 1030 * MIN
    val state = WidgetLogic.stateAt(snapshot(), now, still = true)!!
    assertEquals(false, state.began)
    assertEquals("", state.countdown)
    assertEquals(state.rows.single { it.status == Status.NEXT }.time, state.focus)
    assertEquals(state.focus.at, WidgetLogic.nextChange(snapshot(), now, still = true))
  }

  @Test
  fun nextChangeIsTheSoonestBoundary() {
    assertEquals(900 * MIN, WidgetLogic.nextChange(snapshot(), 800 * MIN))
    assertEquals(1020 * MIN + 30 * MIN, WidgetLogic.nextChange(snapshot(), 1030 * MIN))
    assertEquals(DAY, WidgetLogic.nextChange(snapshot(), 1140 * MIN))
  }

  @Test
  fun nextMinuteIsTheNextWholeMinute() {
    assertEquals(2 * MIN, WidgetLogic.nextMinute(MIN + 1))
    assertEquals(2 * MIN, WidgetLogic.nextMinute(MIN))
  }

  @Test
  fun redrawsEachMinuteWithExactAlarmsAndEveryFewMinutesWithout() {
    val now = 800 * MIN
    val change = 900 * MIN
    assertEquals(801 * MIN, WidgetLogic.nextRedraw(now, change, countdown = true, exact = true))
    assertEquals(805 * MIN, WidgetLogic.nextRedraw(now, change, countdown = true, exact = false))
  }

  @Test
  fun redrawIsNeverLaterThanTheNextChange() {
    val change = 900 * MIN
    assertEquals(change, WidgetLogic.nextRedraw(change - 30_000, change, countdown = true, exact = true))
    // An inexact alarm comes late, so it is asked for early: see AlarmPlanTest.
    assertEquals(change - 3 * MIN, WidgetLogic.nextRedraw(change - 7 * MIN, change, countdown = true, exact = false))
  }

  @Test
  fun withoutACountdownOnlyChangesRedraw() {
    assertEquals(900 * MIN, WidgetLogic.nextRedraw(800 * MIN, 900 * MIN, countdown = false, exact = true))
    assertNull(WidgetLogic.nextRedraw(800 * MIN, null, countdown = false, exact = false))
  }

  @Test
  fun leavesSunriseOutOfTheRowsOnlyWhenAsked() {
    val now = 350 * MIN
    val shown = WidgetLogic.stateAt(snapshot(), now)!!
    val hidden = WidgetLogic.stateAt(snapshot().copy(showSunrise = false), now)!!
    assertEquals(listOf("fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"), shown.rows.map { it.time.prayer })
    assertEquals(listOf("fajr", "dhuhr", "asr", "maghrib", "isha"), hidden.rows.map { it.time.prayer })
    // Nothing else moves: the same prayer is next, as far along the way to it.
    assertEquals(shown.focus, hidden.focus)
    assertEquals(shown.progress, hidden.progress)
    assertEquals(Status.NEXT, hidden.rows[1].status)
  }

  @Test
  fun onlyTheOneRowWidgetGoesWithoutMinuteRedraws() {
    assertEquals(listOf(WidgetSize.ROW), WidgetSize.values().filter { !it.countsDown })
  }

  private val dated = Day(0, "Sunday, March 8, 2026", "Mar 8, 2026", "Ramadan 19, 1447 AH", emptyList())

  @Test
  fun dateFollowsTheSettingForEachSize() {
    val hijri = "Ramadan 19, 1447 AH"
    for (size in WidgetSize.values()) {
      assertNull(WidgetLogic.dateText(dated, DATE_NONE, size))
      assertEquals(hijri, WidgetLogic.dateText(dated, DATE_HIJRI, size))
    }
    assertEquals("Mar 8, 2026", WidgetLogic.dateText(dated, DATE_GREGORIAN, WidgetSize.SMALL))
    assertEquals("Mar 8, 2026", WidgetLogic.dateText(dated, DATE_GREGORIAN, WidgetSize.WIDE))
    assertEquals("Sunday, March 8, 2026", WidgetLogic.dateText(dated, DATE_GREGORIAN, WidgetSize.LARGE))
    assertEquals(hijri, WidgetLogic.dateText(dated, DATE_BOTH, WidgetSize.SMALL))
    assertEquals("Mar 8, 2026  |  $hijri", WidgetLogic.dateText(dated, DATE_BOTH, WidgetSize.WIDE))
    assertEquals("Sunday, March 8, 2026  |  $hijri", WidgetLogic.dateText(dated, DATE_BOTH, WidgetSize.LARGE))
  }

  @Test
  fun dateFallsBackToGregorianWithoutHijri() {
    val plain = dated.copy(hijri = null)
    assertEquals("Mar 8, 2026", WidgetLogic.dateText(plain, DATE_HIJRI, WidgetSize.SMALL))
    assertEquals("Mar 8, 2026", WidgetLogic.dateText(plain, DATE_BOTH, WidgetSize.WIDE))
  }

  @Test
  fun anOlderSnapshotShowsBothDates() {
    // An older app wrote neither field: the defaults keep the large widget as it was.
    val old = Day(startsAt = 0, gregorian = "Sunday, March 8, 2026", hijri = "Ramadan 19, 1447 AH", times = emptyList())
    assertEquals("Sunday, March 8, 2026", old.gregorianShort)
    assertEquals(DATE_BOTH, snapshot().dateDisplay)
    assertEquals("unknown reads as both", "Sunday, March 8, 2026  |  Ramadan 19, 1447 AH", WidgetLogic.dateText(old, "x", WidgetSize.LARGE))
  }

  @Test
  fun dropsAmAndPmForTheNarrowCells() {
    assertEquals("2:38", WidgetLogic.shortTime("2:38 PM"))
    assertEquals("11:49", WidgetLogic.shortTime("11:49 \u0635"))
    assertEquals("14:38", WidgetLogic.shortTime("14:38"))
    assertEquals("noon", WidgetLogic.shortTime("noon"))
  }

  @Test
  fun splitsTheLargeDateOverTwoLinesOnlyWithBothDates() {
    val day = Day(startsAt = 0, gregorian = "Sunday, March 8, 2026", gregorianShort = "Mar 8, 2026", hijri = "Ramadan 19", times = emptyList())
    assertEquals("Sunday, March 8, 2026" to "Ramadan 19", WidgetLogic.dateLines(day, DATE_BOTH))
    assertEquals("Ramadan 19" to null, WidgetLogic.dateLines(day, DATE_HIJRI))
    assertEquals("Sunday, March 8, 2026" to null, WidgetLogic.dateLines(day, DATE_GREGORIAN))
    assertEquals(null to null, WidgetLogic.dateLines(day, DATE_NONE))
    // An unknown setting is read as both, as dateText reads it.
    assertEquals("Sunday, March 8, 2026" to "Ramadan 19", WidgetLogic.dateLines(day, "x"))
    assertEquals("Sunday, March 8, 2026" to null, WidgetLogic.dateLines(day.copy(hijri = null), DATE_BOTH))
  }
}
