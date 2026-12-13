package com.sbladvisory.werd.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val MINUTE = 60_000L
private const val ONE_DAY = 24 * 60 * MINUTE
private const val START = 1_000 * ONE_DAY

private val AZKAR_LABELS =
  AzkarLabels(
    choose = "Your azkar",
    allDone = "All done",
    progress = "{done} of {total} done",
    listsDone = "{done} of {total} lists done",
  )

private val LISTS =
  listOf(
    AzkarList("waking", "Waking", done = 3, total = 3),
    AzkarList("morning-evening", "Morning and evening", done = 4, total = 20),
    AzkarList("after-prayer", "After prayer", done = 0, total = 10),
    AzkarList("sleep", "Sleep", done = 0, total = 8),
  )

/** Morning from 05:00, nothing from 12:00, evening from 15:00; the segments cover two days. */
private fun snapshot(segments: List<Segment> = SEGMENTS) =
  AzkarSnapshot(
    rtl = true,
    theme = "system",
    labels = AZKAR_LABELS,
    lists = LISTS,
    dayStart = START,
    dayEnd = START + ONE_DAY,
    segments = segments,
    segmentsUntil = START + 2 * ONE_DAY,
  )

private val SEGMENTS =
  listOf(
    Segment(START, "sleep", "Sleep time"),
    Segment(START + 300 * MINUTE, "morning-evening", "Morning time"),
    Segment(START + 720 * MINUTE, null, null),
    Segment(START + 900 * MINUTE, "morning-evening", "Evening time"),
  )

class AzkarLogicTest {
  @Test
  fun suggestsTheListOfTheCurrentSegment() {
    val state = AzkarLogic.stateAt(snapshot(), START + 400 * MINUTE)
    assertEquals("morning-evening", state.suggested?.list?.id)
    assertEquals("Morning time", state.title)
    assertEquals(4, state.suggested?.done)
    assertEquals(200, state.suggested?.progress)
  }

  @Test
  fun suggestsNothingBetweenSegmentsThatSayNothing() {
    val state = AzkarLogic.stateAt(snapshot(), START + 800 * MINUTE)
    assertNull(state.suggested)
    assertNull(state.title)
    assertEquals(1, state.listsDone)
  }

  @Test
  fun aSegmentStartsAtItsFirstMillisecond() {
    assertEquals("Evening time", AzkarLogic.stateAt(snapshot(), START + 900 * MINUTE).title)
    assertNull(AzkarLogic.stateAt(snapshot(), START + 900 * MINUTE - 1).title)
  }

  @Test
  fun countsStartAgainAtMidnight() {
    val state = AzkarLogic.stateAt(snapshot(), START + ONE_DAY + 400 * MINUTE)
    assertTrue(state.lists.all { it.done == 0 })
    assertEquals(0, state.listsDone)
    assertFalse(state.lists.first().finished)
  }

  @Test
  fun countsAreNotShownBeforeTheirDay() {
    // The clock was set back past the day the counts were written on.
    val state = AzkarLogic.stateAt(snapshot(), START - MINUTE)
    assertTrue(state.lists.all { it.done == 0 })
  }

  @Test
  fun suggestsNothingOnceTheSegmentsRunOut() {
    val state = AzkarLogic.stateAt(snapshot(), START + 2 * ONE_DAY + MINUTE)
    assertNull(state.suggested)
    assertEquals(LISTS.size, state.lists.size)
  }

  @Test
  fun aFinishedListIsDone() {
    val state = AzkarLogic.stateAt(snapshot(), START + 10 * MINUTE)
    assertTrue(state.lists.first().finished)
    assertEquals(1000, state.lists.first().progress)
    assertFalse(AzkarListState(AzkarList("x", "Empty", 0, 0), 0).finished)
    assertEquals(0, AzkarListState(AzkarList("x", "Empty", 0, 0), 0).progress)
  }

  @Test
  fun nextChangeIsTheNextSegmentOrMidnight() {
    assertEquals(START + 300 * MINUTE, AzkarLogic.nextChange(snapshot(), START + MINUTE))
    // After the last segment of the day, midnight comes first.
    assertEquals(START + ONE_DAY, AzkarLogic.nextChange(snapshot(), START + 1000 * MINUTE))
    // Past midnight, the end of the segments.
    assertEquals(START + 2 * ONE_DAY, AzkarLogic.nextChange(snapshot(), START + ONE_DAY + MINUTE))
    assertNull(AzkarLogic.nextChange(snapshot(), START + 3 * ONE_DAY))
  }

  @Test
  fun withoutSegmentsOnlyMidnightMatters() {
    val s = snapshot(segments = emptyList())
    assertNull(AzkarLogic.stateAt(s, START + MINUTE).suggested)
    assertEquals(START + ONE_DAY, AzkarLogic.nextChange(s, START + MINUTE))
    assertNull(AzkarLogic.nextChange(s, START + ONE_DAY))
  }

  @Test
  fun fillsTheNumbersWithPlainDigits() {
    assertEquals("4 of 20 done", AzkarLogic.fill(AZKAR_LABELS.progress, 4, 20))
    assertEquals("4/20", AzkarLogic.count(4, 20))
  }
}
