package com.sbladvisory.werd.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val SEC = 1000L
private const val MIN = 60 * SEC
private const val HOUR = 60 * MIN

class AlarmPlanTest {
  private fun plan(
    now: Long = 0,
    nextChange: Long? = 3 * HOUR,
    countdown: Boolean = true,
    exact: Boolean = true,
    still: Boolean = false,
    sdk: Int = 34,
    alerts: List<Long> = emptyList(),
    lastBackup: Long = -DAY,
  ) = AlarmPlanner.plan(now, nextChange, countdown, exact, still, sdk, alerts, lastBackup)

  /**
   * The latest an inexact alarm comes, as Android 12 to 16 work it out: three
   * quarters of the wait after its time, at most [longest], and never nearer
   * than 5 seconds.
   */
  private fun latest(now: Long, at: Long, longest: Long): Long {
    val trigger = maxOf(at, now + 5 * SEC)
    return trigger + minOf((trigger - now) * 3 / 4, longest)
  }

  @Test
  fun aWidgetStandsStillOnlyWhereARestingPhoneHoldsItsMinutesBack() {
    assertTrue(AlarmPlanner.still(rest = true, exact = false, sdk = 34))
    assertTrue(AlarmPlanner.still(rest = true, exact = true, sdk = 30))
    // Android 12 lets 72 exact alarms an hour through.
    assertFalse(AlarmPlanner.still(rest = true, exact = true, sdk = 31))
    assertFalse(AlarmPlanner.still(rest = false, exact = false, sdk = 34))
  }

  @Test
  fun redrawsEachMinuteEvenInBatterySaver() {
    // Not Timing.WINDOW, which Battery Saver holds back until it is off.
    assertEquals(Alarm(Timing.EXACT, MIN), plan().redraw)
    assertEquals(Alarm(Timing.EXACT, 3 * HOUR), plan(countdown = false).redraw)
  }

  @Test
  fun anInexactAlarmStandsByToNoticeThatExactOnesWereTurnedOff() {
    // Turning them off deletes every exact alarm, and only those.
    assertEquals(Alarm(Timing.LOOSE, COUNTDOWN_WATCH_MS), plan().backup)
    // Never due while the minute redraws, which move it on, still come.
    assertTrue(plan().backup!!.at > plan().redraw!!.at)
    assertEquals(Alarm(Timing.LOOSE, WATCH_MS), plan(countdown = false).backup)
    assertNull(plan(sdk = 30).backup)
  }

  @Test
  fun setsNothingForSomeoneWithNoWidgetAndNoAlert() {
    val nothing = AlarmPlan(null, null, null)
    for (sdk in listOf(24, 30, 31, 33, 34, 37)) {
      for (exact in listOf(true, false)) {
        assertEquals(nothing, plan(nextChange = null, countdown = false, exact = exact, sdk = sdk))
      }
    }
    // Alerts that have gone out are nothing to look after.
    assertEquals(nothing, plan(now = 5 * HOUR, nextChange = null, countdown = false, alerts = listOf(HOUR)))
  }

  @Test
  fun withNoWidgetTheAlertsHaveAGuardOnlyWhereTheyCanBeTakenAway() {
    val alerts = listOf(6 * HOUR)
    val (redraw, backup, guard) = plan(nextChange = null, countdown = false, alerts = alerts)
    assertNull(redraw)
    assertNull(backup)
    assertTrue(guard!!.wakes)
    assertEquals(Timing.LOOSE, guard.timing)
    assertNull(plan(alerts = alerts, sdk = 30).guard)
    // Inexact alerts are not taken away.
    assertNull(plan(alerts = alerts, exact = false).guard)
  }

  @Test
  fun theGuardComesWithTimeToSpareBeforeEachAlertAndWakesOnceForIt() {
    val alerts = listOf(5 * HOUR, 5 * HOUR + 30 * MIN, 12 * HOUR, 15 * HOUR, 17 * HOUR, 17 * HOUR + 30 * MIN, 19 * HOUR)
    // Delivered as early as it may be, and as late.
    for (late in listOf(false, true)) {
      var now = 0L
      val wakes = mutableListOf<Long>()
      while (true) {
        val guard = plan(now = now, nextChange = null, countdown = false, alerts = alerts).guard ?: break
        val latest = latest(now, guard.at, LOOSE_WINDOW_MS)
        val alert = alerts.first { it > latest }
        assertTrue(alert - latest >= GUARD_LEAD_MS)
        now = if (late) latest else guard.at
        wakes += now
      }
      assertTrue("${wakes.size}", wakes.size <= alerts.size)
      // Turned off at any moment, an alert more than 70 minutes away finds a guard on the way to it.
      for (alert in alerts.filter { a -> alerts.none { it < a && a - it < 2 * HOUR } }) {
        assertTrue(wakes.any { it in alert - 70 * MIN..alert - GUARD_LEAD_MS })
      }
    }
  }

  @Test
  fun withoutExactAlarmsAWidgetIsRedrawnByTheTimeItMustChange() {
    // From 10 seconds before the change, where there is no aiming left, to 5 hours.
    for (left in 11 * SEC..5 * HOUR step 7 * SEC) {
      for (countdown in listOf(true, false)) {
        val (redraw, backup) = plan(now = MIN, nextChange = MIN + left, countdown = countdown, exact = false)
        assertEquals(Timing.WINDOW, redraw!!.timing)
        assertTrue("$left", redraw.at > MIN)
        assertTrue("$left", latest(MIN, redraw.at, WINDOW_MS) <= MIN + left)
        // The one Battery Saver lets through, with a longer window.
        assertEquals(Timing.LOOSE, backup!!.timing)
        assertTrue("$left", latest(MIN, backup.at, LOOSE_WINDOW_MS) <= MIN + left)
      }
    }
  }

  @Test
  fun aStillWidgetAsksForTheChangeItselfAndKeepsItsDistance() {
    val (redraw, backup) = plan(exact = false, still = true)
    // Held back until the phone no longer rests.
    assertEquals(Alarm(Timing.WINDOW, MIN), redraw)
    assertEquals(Alarm(Timing.LOOSE, 3 * HOUR), backup)
    val now = 3 * HOUR + MIN
    val soon = plan(now = now, nextChange = now + 5 * MIN, exact = false, still = true, lastBackup = now)
    assertEquals(now + LOOSE_GAP_MS, soon.backup!!.at)
    // A redraw that is not the backup's leaves the change where it is.
    val opened = plan(now = now, nextChange = now + 5 * MIN, exact = false, still = true, lastBackup = now - HOUR)
    assertEquals(now + 5 * MIN, opened.backup!!.at)
    // The clock was set back.
    val back = plan(now = now, nextChange = now + 5 * MIN, exact = false, still = true, lastBackup = now + DAY)
    assertEquals(now + 5 * MIN, back.backup!!.at)
  }

  @Test
  fun upToAndroid13WhatSharesTheAlertsSlotWakesThePhone() {
    fun backup(vararg alerts: Long, now: Long = 0, countdown: Boolean = false, still: Boolean = false, sdk: Int = 33) =
      plan(now, 3 * HOUR, countdown, exact = false, still, sdk, alerts.toList()).backup
    fun wake(at: Long) = Alarm(Timing.LOOSE, at, wakes = true)
    // At an alert's time, and one that no other follows closely.
    assertEquals(wake(4 * HOUR), backup(4 * HOUR))
    assertEquals(wake(5 * HOUR + 10 * MIN), backup(2 * HOUR, 5 * HOUR, 5 * HOUR + 10 * MIN, 9 * HOUR))
    assertEquals(wake(3 * HOUR), backup(HOUR))
    // Beside a countdown, first ahead of the change and of the next alert.
    assertEquals(wake(2 * HOUR), backup(4 * HOUR, countdown = true))
    assertEquals(wake(90 * MIN), backup(2 * HOUR + 40 * MIN, 4 * HOUR, countdown = true))
    // Then at the change, unless an alert follows it closely.
    assertEquals(wake(3 * HOUR), backup(5 * HOUR, now = 2 * HOUR, countdown = true))
    assertEquals(wake(3 * HOUR), backup(5 * HOUR, countdown = true, still = true))
    assertEquals(wake(4 * HOUR), backup(4 * HOUR, now = 2 * HOUR, countdown = true))
    // From Android 14 on, and with no alerts, nothing can be held back.
    assertEquals(Alarm(Timing.LOOSE, 2 * HOUR), backup(4 * HOUR, countdown = true, sdk = 34))
    assertEquals(Alarm(Timing.LOOSE, 2 * HOUR), backup(countdown = true))
  }

  @Test
  fun upToAndroid11AStillWidgetSetsOneAlarmClearOfTheAlerts() {
    fun backup(vararg alerts: Long, now: Long = 0) = plan(now, sdk = 30, still = true, alerts = alerts.toList()).backup!!
    assertEquals(Alarm(Timing.WINDOW, MIN), plan(sdk = 30, still = true).redraw)
    // It wakes the phone: left to when the phone is next used, it could come just before an alert.
    assertEquals(Alarm(Timing.EXACT, 3 * HOUR, wakes = true), backup())
    assertEquals(3 * HOUR, backup(3 * HOUR).at)
    // An alarm 5 minutes before a reminder would hold it back for 4: they come together.
    assertEquals(3 * HOUR + 5 * MIN, backup(3 * HOUR, 3 * HOUR + 5 * MIN).at)
    assertEquals(3 * HOUR, backup(3 * HOUR + 10 * MIN).at)
    // One just before leaves it to wait, and then the alert after it would.
    assertEquals(3 * HOUR + 4 * MIN, backup(3 * HOUR - 5 * MIN).at)
    assertEquals(3 * HOUR + 12 * MIN, backup(3 * HOUR - 5 * MIN, 3 * HOUR + 12 * MIN).at)
    assertEquals(3 * HOUR + 6 * MIN, backup(now = 3 * HOUR - 3 * MIN).at)
  }

  @Test
  fun aimsAsLateAsItCan() {
    // An alarm that is usually late is asked for no earlier than it must be.
    assertEquals(3 * HOUR - 10 * MIN, plan(countdown = false, exact = false).redraw!!.at)
    assertEquals(2 * HOUR, plan(countdown = false, exact = false).backup!!.at)
    assertEquals(4 * MIN, AlarmPlanner.aim(0, 7 * MIN, WINDOW_MS))
    // The last seconds: nothing to aim, and no string of ever closer redraws.
    assertEquals(8 * SEC, AlarmPlanner.aim(0, 8 * SEC, WINDOW_MS))
    assertEquals(0, AlarmPlanner.aim(0, 0, WINDOW_MS))
  }

  private companion object {
    const val DAY = 24 * HOUR
  }
}
