package com.sbladvisory.werd.widgets

import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

private const val MIN = 60 * 1000L
private const val HOUR = 60 * MIN
private const val STEP = 10 * 1000L

/**
 * A day of a phone that rests (Battery Saver) from some moment on, without
 * exact alarms, played as Android's AlarmManagerService delivers inexact
 * alarms: all that are due go out together, when the wait of one of them is
 * over or another app's alarm comes; one that does not wake the phone waits
 * until it is awake; and while it rests, each alarm of the app that is let
 * through counts against the app's quota, the alerts and the widgets' alike.
 */
private class RestingDay(val sdk: Int, val alerts: List<Long>, val changes: List<Long>, seed: Int) {
  private val random = Random(seed)
  private val steps = (DAY / STEP).toInt()
  private val restsFrom = random.nextLong(0, 12 * HOUR)
  /** Moments at which another app wakes the phone, and stretches in which someone uses it. */
  private val others = BooleanArray(steps).also { a -> val every = random.nextInt(2, 120); a.indices.forEach { a[it] = random.nextInt(every * 6) == 0 } }
  private val inUse =
    BooleanArray(steps).also { a -> repeat(random.nextInt(0, 60)) { val from = random.nextInt(steps); for (i in from until minOf(steps, from + random.nextInt(6, 120))) a[i] = true } }

  /** Alerts that were due but had to wait for the quota, and when. */
  val heldBack = mutableSetOf<Pair<Long, Long>>()
  val came = mutableSetOf<Long>()
  /** When the widgets' alarms used the quota. */
  val used = mutableListOf<Long>()
  /** The most of the app's alarms in any hour. */
  var busiest = 0

  private class Waiting(val at: Long, val until: Long, val wakes: Boolean)

  private fun loose(now: Long, at: Long, wakes: Boolean): Waiting {
    val due = maxOf(at, now + 5000)
    return Waiting(due, due + minOf((due - now) * 3 / 4, HOUR), wakes)
  }

  fun play(widget: Boolean): RestingDay {
    val history = mutableListOf<Long>()
    fun allowed(now: Long) =
      if (sdk < 34) history.none { now - it < 9 * MIN } else history.count { now - it < HOUR } < 7
    val waiting = alerts.associateWith { loose(-DAY, it, wakes = true) }.toMutableMap()
    var redraw: Waiting? = null
    var backup: Waiting? = null
    var lastBackup = -DAY

    fun draw(now: Long, rests: Boolean) {
      val still = AlarmPlanner.still(rests, exact = false, sdk = sdk)
      val plan =
        AlarmPlanner.plan(now, changes.firstOrNull { it > now }, true, false, still, sdk, alerts, lastBackup)
      redraw = plan.redraw?.let { Waiting(it.at, it.at + minOf((it.at - now) * 3 / 4, 10 * MIN), false) }
      backup = plan.backup?.let { loose(now, it.at, false) }
    }

    if (widget) draw(0, rests = false)
    for (i in 1 until steps) {
      val now = i * STEP
      val rests = now >= restsFrom
      val open = !rests || allowed(now)
      if (!open) waiting.filterValues { it.at <= now }.keys.forEach { heldBack += it to now }
      val dueAlerts = if (open) waiting.filterValues { it.at <= now } else emptyMap()
      val dueRedraw = redraw?.takeIf { !rests && it.at <= now }
      val dueBackup = backup?.takeIf { open && it.at <= now }
      val due = dueAlerts.values + listOfNotNull(dueRedraw, dueBackup)
      if (!others[i] && due.none { it.until <= now && (it.wakes || inUse[i]) }) continue
      for (alert in dueAlerts.keys) {
        waiting.remove(alert)
        came += alert
        if (rests) history += now
      }
      if (dueBackup != null) {
        lastBackup = now
        if (rests) {
          history += now
          used += now
        }
      }
      if (dueRedraw != null || dueBackup != null) draw(now, rests)
      busiest = maxOf(busiest, history.count { now - it < HOUR })
    }
    return this
  }

  companion object {
    const val DAY = 24 * HOUR
  }
}

class RestingPhoneTest {
  private val prayers = listOf(5 * HOUR, 12 * HOUR, 15 * HOUR, 17 * HOUR + 30 * MIN, 19 * HOUR)
  /** The widgets' changes: the prayers, 30 minutes after them, sunrise, and an azkar list's own times. */
  private val changes =
    (prayers + prayers.map { it + SINCE_MS } + listOf(6 * HOUR + 20 * MIN, 9 * HOUR, 18 * HOUR + 40 * MIN, 21 * HOUR)).sorted()

  private val alerts =
    mapOf(
      "every prayer" to prayers,
      "and the reminders" to (prayers + listOf(5 * HOUR + 30 * MIN, 15 * HOUR + 30 * MIN, 21 * HOUR)).sorted(),
      "reminders close behind" to (prayers + listOf(5 * HOUR + 10 * MIN, 15 * HOUR + 22 * MIN, 19 * HOUR + 15 * MIN)).sorted(),
      "early alerts and sunrise" to (prayers.map { it - 15 * MIN } + listOf(6 * HOUR + 20 * MIN, 18 * HOUR)).sorted(),
      "two prayers only" to listOf(5 * HOUR, 19 * HOUR),
    )

  @Test
  fun noAlertIsHeldBackBecauseOfAWidget() {
    for (sdk in listOf(31, 34)) for ((name, times) in alerts) for (seed in 0 until 120) {
      val without = RestingDay(sdk, times, changes, seed).play(widget = false)
      val with = RestingDay(sdk, times, changes, seed).play(widget = true)
      assertEquals(times.toSet(), with.came)
      val more = (with.heldBack - without.heldBack).map { (alert, at) -> "${alert / MIN} at ${at / MIN}" }
      assertTrue("Android $sdk, $name, day $seed: $more", more.isEmpty())
    }
  }

  @Test
  fun theWidgetsAndTheAlertsStayWithinAnHoursQuota() {
    for ((_, times) in alerts) for (seed in 0 until 300) {
      val day = RestingDay(34, times, changes, seed).play(widget = true)
      assertTrue("${day.busiest}", day.busiest < 7)
      // The first finds out that the phone rests, and no two are within half an hour.
      day.used.zipWithNext { a, b -> assertTrue("${(b - a) / MIN}", b - a >= LOOSE_GAP_MS) }
    }
  }

  @Test
  fun aWidgetIsStillRedrawnWhileThePhoneRests() {
    // Someone with alerts off, and someone with them on.
    for (times in listOf(emptyList(), prayers)) for (sdk in listOf(31, 34)) {
      val counts = (0 until 100).map { RestingDay(sdk, times, changes, it).play(widget = true).used.size }
      assertTrue("$counts", counts.count { it >= 2 } > 90)
    }
    assertEquals(0, RestingDay(34, prayers, changes, 1).play(widget = false).used.size)
  }
}
