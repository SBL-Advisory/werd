package com.sbladvisory.werd.widgets

import org.json.JSONObject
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
    AzkarList("waking", "Waking", total = 3, rounds = listOf(AzkarRound(START, START + ONE_DAY, done = 3))),
    AzkarList(
      "morning-evening",
      "Morning and evening",
      total = 20,
      rounds = listOf(AzkarRound(START + 210 * MINUTE, START + 900 * MINUTE, done = 4)),
    ),
    AzkarList("after-prayer", "After prayer", total = 10, rounds = emptyList()),
    // Read before midnight, still the same night's after it.
    AzkarList("sleep", "Sleep", total = 8, rounds = listOf(AzkarRound(START - 500 * MINUTE, START + 900 * MINUTE, done = 5))),
  )

/** Morning from 05:00, nothing from 12:00, evening from 15:00; the segments cover two days. */
private fun snapshot(segments: List<Segment> = SEGMENTS) =
  AzkarSnapshot(
    rtl = true,
    theme = "system",
    labels = AZKAR_LABELS,
    lists = LISTS,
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
  fun aListStartsAgainWhenItsRoundIsOver() {
    fun done(at: Long, list: String) = AzkarLogic.stateAt(snapshot(), at).lists.first { it.list.id == list }.done
    // The evening azkar are suggested from here: those of the morning do not count for them.
    val evening = START + 900 * MINUTE
    assertEquals(4, done(evening - 1, "morning-evening"))
    assertEquals(0, done(evening, "morning-evening"))
    assertEquals("Evening time", AzkarLogic.stateAt(snapshot(), evening).title)
    // Each list has its own rounds.
    assertEquals(3, done(evening, "waking"))
    assertEquals(0, done(START + ONE_DAY, "waking"))
  }

  @Test
  fun midnightDoesNotEndARound() {
    val night = snapshot().copy(lists = LISTS.filter { it.id == "sleep" })
    assertEquals(5, AzkarLogic.stateAt(night, START - MINUTE).lists.first().done)
    assertEquals(5, AzkarLogic.stateAt(night, START).lists.first().done)
  }

  @Test
  fun aRoundReadBeforeItStartsShowsFromItsStart() {
    val rounds = listOf(AzkarRound(START, START + 100, done = 20), AzkarRound(START + 100, START + 200, done = 7))
    val s = snapshot().copy(lists = listOf(AzkarList("morning-evening", "Morning and evening", 20, rounds)))
    assertEquals(20, AzkarLogic.stateAt(s, START + 99).lists.first().done)
    assertEquals(7, AzkarLogic.stateAt(s, START + 100).lists.first().done)
    assertEquals(0, AzkarLogic.stateAt(s, START + 200).lists.first().done)
  }

  @Test
  fun countsAreNotShownBeforeTheirRound() {
    // The clock was set back past the rounds the counts were made in.
    val state = AzkarLogic.stateAt(snapshot(), START - ONE_DAY)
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
    assertFalse(AzkarListState(AzkarList("x", "Empty", 0, emptyList()), 0).finished)
    assertEquals(0, AzkarListState(AzkarList("x", "Empty", 0, emptyList()), 0).progress)
  }

  @Test
  fun nextChangeIsTheNextSegmentOrTheEndOfARound() {
    assertEquals(START + 210 * MINUTE, AzkarLogic.nextChange(snapshot(), START + MINUTE))
    assertEquals(START + 300 * MINUTE, AzkarLogic.nextChange(snapshot(), START + 210 * MINUTE))
    // After the last segment of the day, the waking round ends first.
    assertEquals(START + ONE_DAY, AzkarLogic.nextChange(snapshot(), START + 1000 * MINUTE))
    // Then the end of the segments.
    assertEquals(START + 2 * ONE_DAY, AzkarLogic.nextChange(snapshot(), START + ONE_DAY + MINUTE))
    assertNull(AzkarLogic.nextChange(snapshot(), START + 3 * ONE_DAY))
  }

  @Test
  fun withoutSegmentsOnlyTheRoundsMatter() {
    val s = snapshot(segments = emptyList())
    assertNull(AzkarLogic.stateAt(s, START + MINUTE).suggested)
    assertEquals(START + 210 * MINUTE, AzkarLogic.nextChange(s, START + MINUTE))
    assertNull(AzkarLogic.nextChange(s, START + ONE_DAY))
  }

  private fun stored(list: String, more: String = "") =
    SnapshotStore.parseAzkar(
      JSONObject(
        """{"version": 1, "rtl": true, "theme": "system", "segments": [], "segmentsUntil": 0, $more
          "labels": {"choose": "", "allDone": "", "progress": "", "listsDone": ""},
          "lists": [{"id": "sleep", "name": "Sleep", "total": 8, $list}]}""",
      ),
    )!!

  @Test
  fun readsTheRoundsOfAStoredSnapshot() {
    val rounds = stored(""""rounds": [{"from": 10, "until": 20, "done": 8}]""").lists.first().rounds
    assertEquals(listOf(AzkarRound(10, 20, 8)), rounds)
  }

  @Test
  fun keepsTheCountsOfASnapshotFromBeforeTheRounds() {
    // Between an update and the first start of the app.
    val rounds = stored(""""done": 6""", more = """"dayStart": 10, "dayEnd": 20,""").lists.first().rounds
    assertEquals(listOf(AzkarRound(10, 20, 6)), rounds)
  }

  @Test
  fun fillsTheNumbersWithPlainDigits() {
    assertEquals("4 of 20 done", AzkarLogic.fill(AZKAR_LABELS.progress, 4, 20))
    assertEquals("4/20", AzkarLogic.count(4, 20))
  }
}
