package com.sbladvisory.werd.widgets

import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

private const val SEC = 1000L
private const val MIN = 60 * SEC
private const val HOUR = 60 * MIN
private const val DAY = 24 * HOUR
private const val STEP = 10 * SEC

/**
 * A day of a phone that rests (Battery Saver) from some moment on, played as
 * Android's AlarmManagerService delivers alarms:
 * - One that does not wake the phone goes out while the phone is awake.
 * - Those that wake it go out only when one of them, this app's or another's,
 *   is at the end of its wait. Then everything that is due goes with it.
 * - While the phone rests, each delivery to the app counts against its quota,
 *   the alerts and the widgets' alike. From Android 12 on, exact alarms have a
 *   quota of their own that is never reached.
 *
 * [exact] says whether exact alarms are allowed at a moment. Turning them off
 * deletes those that are set, and the app hears of it only from an alarm that
 * is left. It is told when they are allowed again. The alerts of [prayers] are
 * alarm clocks where exact alarms are allowed: Android never holds those back.
 */
private class RestingDay(
  val sdk: Int,
  val alerts: List<Long>,
  val changes: List<Long>,
  val prayers: List<Long>,
  seed: Int,
  val exact: (Long) -> Boolean,
) {
  private val steps = (DAY / STEP).toInt()
  private val random = Random(seed)
  private val restsFrom = random.nextLong(0, 12 * HOUR)
  private val every = random.nextInt(2, 120) * 6
  /** Moments at which another app's alarm wakes the phone, and at which one that does not is delivered if it is awake. */
  private val wakesUp = BooleanArray(steps) { random.nextInt(every) == 0 }
  private val quiet = BooleanArray(steps) { random.nextInt(every) == 0 }
  /** Stretches in which someone uses the phone. */
  private val awake =
    BooleanArray(steps).also { a ->
      repeat(random.nextInt(0, 60)) {
        val from = random.nextInt(steps)
        a.fill(true, from, minOf(steps, from + random.nextInt(6, 120)))
      }
    }

  /** When each alert came. */
  val came = mutableMapOf<Long, Long>()
  /** When the widgets' alarms used the quota. */
  val used = mutableListOf<Long>()
  /** When the first of the widgets' alarms came while the phone rests. */
  var first = Long.MAX_VALUE
  /** The most of the app's alarms in any hour. */
  var busiest = 0
  /** The longest that someone could see a countdown past its prayer. */
  var belowZero = 0L

  private class Waiting(val alarm: Alarm, now: Long, val clock: Boolean = false) {
    val at = maxOf(alarm.at, now + 5 * SEC)
    val until = at + when (alarm.timing) {
      Timing.EXACT -> 0
      Timing.WINDOW -> minOf((at - now) * 3 / 4, WINDOW_MS)
      Timing.LOOSE -> minOf((at - now) * 3 / 4, LOOSE_WINDOW_MS)
    }
  }

  fun play(widget: Boolean): RestingDay {
    val history = mutableListOf<Long>()
    val waiting = mutableMapOf<Long, Waiting>()
    var redraw: Waiting? = null
    var backup: Waiting? = null
    var guard: Waiting? = null
    var lastBackup = -DAY
    var known = exact(0)
    var countsTo = Long.MAX_VALUE

    fun plan(now: Long) = alerts.filter { it > now && it !in came }.forEach {
      waiting[it] = Waiting(Alarm(if (exact(maxOf(now, 0))) Timing.EXACT else Timing.LOOSE, it, wakes = true), now, clock = it in prayers)
    }
    fun free(it: Waiting) = it.alarm.timing == Timing.EXACT && (sdk >= 31 || it.clock)
    fun draw(now: Long) {
      val still = AlarmPlanner.still(now >= restsFrom, exact(now), sdk)
      val next = if (widget) changes.firstOrNull { it > now } else null
      val plan = AlarmPlanner.plan(now, next, widget, exact(now), still, sdk, alerts, lastBackup)
      redraw = plan.redraw?.let { Waiting(it, now) }
      backup = plan.backup?.let { Waiting(it, now) }
      guard = plan.guard?.let { Waiting(it, now) }
      val counts = widget && !still && prayers.none { now - it in 0 until SINCE_MS }
      countsTo = prayers.firstOrNull { counts && it > now } ?: Long.MAX_VALUE
    }

    plan(-DAY)
    draw(0)
    for (i in 1 until steps) {
      val now = i * STEP
      val rests = now >= restsFrom
      if (exact(now - STEP) && !exact(now)) {
        waiting.values.removeAll { it.alarm.timing == Timing.EXACT }
        redraw = redraw?.takeIf { it.alarm.timing != Timing.EXACT }
      } else if (!exact(now - STEP) && exact(now)) {
        // An alert that was due and still waited is not planned again: expo-notifications drops it.
        waiting.clear()
        plan(now)
        draw(now)
        known = true
      }
      history.removeAll { now - it >= HOUR }
      val open = if (sdk < 34) history.none { now - it < REST_SLOT_MS } else history.size < 7
      fun due(it: Waiting?) =
        it != null && it.at <= now && (!rests || free(it) || open && it.alarm.timing != Timing.WINDOW)
      val dueAlerts = waiting.filterValues { due(it) }
      val dueOwn = listOfNotNull(redraw, backup, guard).filter { due(it) }
      val wakeful = wakesUp[i] || (dueAlerts.values + dueOwn).any { it.alarm.wakes && it.until <= now }
      if (!wakeful && !(awake[i] && (quiet[i] || dueOwn.any { !it.alarm.wakes && it.until <= now }))) {
        if (awake[i] && rests) belowZero = maxOf(belowZero, now - countsTo)
        continue
      }
      val alertsNow = if (wakeful) dueAlerts else emptyMap()
      val own = dueOwn.filter { wakeful || !it.alarm.wakes }
      for (alert in alertsNow.keys) {
        waiting.remove(alert)
        came[alert] = now
      }
      if (rests) {
        val counted = (alertsNow.values + own).filterNot { free(it) }
        repeat(counted.size) { history += now }
        if (own.isNotEmpty()) first = minOf(first, now)
        if (own.any { it === backup && !free(it) }) used += now
      }
      busiest = maxOf(busiest, history.size)
      if (own.any { it === backup }) lastBackup = now
      if (own.isEmpty()) continue
      draw(now)
      if (known != exact(now)) {
        known = exact(now)
        plan(now)
      }
    }
    return this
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
      "reminders at once" to (prayers + listOf(5 * HOUR + 4 * MIN, 12 * HOUR + 32 * MIN, 19 * HOUR + 35 * MIN)).sorted(),
      "early alerts and sunrise" to (prayers.map { it - 15 * MIN } + listOf(6 * HOUR + 20 * MIN, 18 * HOUR)).sorted(),
      "two prayers only" to listOf(5 * HOUR, 19 * HOUR),
    )

  private fun day(sdk: Int, times: List<Long>, seed: Int, exact: (Long) -> Boolean = { sdk < 31 }) =
    RestingDay(sdk, times, changes, prayers, seed, exact)

  private fun came(day: Map<Long, Long>) = day.map { (alert, at) -> "${alert / MIN} at ${at / MIN}" }

  @Test
  fun noAlertIsLaterBecauseOfAWidget() {
    for (sdk in listOf(31, 34)) for ((name, times) in alerts) for (seed in 0 until 40) {
      val without = day(sdk, times, seed).play(widget = false).came
      val with = day(sdk, times, seed).play(widget = true).came
      val later = without.filter { (alert, at) -> with[alert].let { it == null || it > at } }
      assertTrue("Android $sdk, $name, day $seed: ${came(later)} without, ${came(with)} with", later.isEmpty())
    }
  }

  @Test
  fun upToAndroid11OnlyTheFirstOfTheWidgetsAlarmsCanHoldAnAlertBack() {
    for ((name, times) in alerts) for (seed in 0 until 60) {
      val without = day(30, times, seed).play(widget = false).came
      val with = day(30, times, seed).play(widget = true)
      // A minute tick set before Battery Saver came on. It goes out when the phone is next used.
      val later = without.filter { (alert, at) -> with.came.getValue(alert) > at && alert - with.first !in 0..REST_SLOT_MS }
      assertTrue("$name, day $seed: ${came(later)} without, ${came(with.came)} with", later.isEmpty())
    }
  }

  @Test
  fun exactAlertsAreOnTimeAndComeBackWhenExactAlarmsAreTurnedOff() {
    for (sdk in listOf(31, 34)) for ((name, times) in alerts) for (seed in 0 until 12) for (widget in listOf(true, false)) {
      assertEquals(times.associateWith { it }, day(sdk, times, seed) { true }.play(widget).came)
      val off = (8 + seed % 6) * HOUR
      val on = 18 * HOUR + 10 * MIN
      val day = day(sdk, times, seed) { it !in off until on }.play(widget)
      for (alert in times) {
        // Too soon after they were turned off for the guard, or due and still waiting when they were allowed again.
        if (alert - off in 0..GUARD_LEAD_MS + LOOSE_WINDOW_MS || on - alert in 0..LOOSE_WINDOW_MS + REST_SLOT_MS) continue
        val late = day.came[alert]?.minus(alert)
        val most = if (alert in off until on) LOOSE_WINDOW_MS + REST_SLOT_MS else 0
        assertTrue("Android $sdk, $name, day $seed, widget $widget: ${alert / MIN} was $late late", late != null && late <= most)
      }
    }
  }

  @Test
  fun aCountdownSeldomRunsPastItsPrayer() {
    for (sdk in listOf(31, 34)) for ((name, times) in alerts) {
      val past = (0 until 50).map { day(sdk, times, it).play(widget = true).belowZero }
      assertTrue("Android $sdk, $name: $past", past.count { it > 0 } <= 6 && past.max() < 90 * MIN)
    }
  }

  @Test
  fun theWidgetsAndTheAlertsStayWithinAnHoursQuota() {
    for ((_, times) in alerts) for (seed in 0 until 50) {
      val day = day(34, times, seed).play(widget = true)
      assertTrue("${day.busiest}", day.busiest < 7)
      // The first finds out that the phone rests, and no two are within half an hour.
      day.used.zipWithNext { a, b -> assertTrue("${(b - a) / MIN}", b - a >= LOOSE_GAP_MS) }
    }
  }

  @Test
  fun aWidgetIsStillRedrawnWhileThePhoneRests() {
    // Someone with alerts off, and someone with them on.
    for (times in listOf(emptyList(), prayers)) for (sdk in listOf(31, 34)) {
      val counts = (0 until 100).map { day(sdk, times, it).play(widget = true).used.size }
      assertTrue("$counts", counts.count { it >= 2 } > 90)
    }
    assertEquals(0, day(34, prayers, 1).play(widget = false).used.size)
  }
}
