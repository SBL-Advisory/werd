package com.sbladvisory.werd.widgets

import android.app.AlarmManager
import android.app.PendingIntent

/** How an alarm is set. */
enum class Timing {
  /** To the minute, in Battery Saver too. Needs the exact alarm permission from Android 12 on. */
  EXACT,

  /** Between its time and three quarters of the wait again, at most [WINDOW_MS]. Battery Saver holds it back. */
  WINDOW,

  /** As [WINDOW] but up to [LOOSE_WINDOW_MS] late, and in Battery Saver too. */
  LOOSE,
}

/** An alarm for [at]. Only one that [wakes] goes out while the phone sleeps: nothing is shown then. */
data class Alarm(val timing: Timing, val at: Long, val wakes: Boolean = false)

/**
 * The next [redraw], a [backup] for when that alarm is held back or taken
 * away, and a [guard] over the planned alerts.
 */
data class AlarmPlan(val redraw: Alarm?, val backup: Alarm?, val guard: Alarm?)

/** The longest Android 12 and later let the two inexact kinds wait past their time. */
const val WINDOW_MS = 10 * 60 * 1000L
const val LOOSE_WINDOW_MS = 60 * 60 * 1000L

/** How often to look whether exact alarms were turned off: beside a countdown, and with nothing that counts. */
const val COUNTDOWN_WATCH_MS = 10 * 60 * 1000L
const val WATCH_MS = 60 * 60 * 1000L

/**
 * While the phone rests (Battery Saver, or left alone for long), Android lets
 * few alarms of an app through, the planned alerts among them: up to Android
 * 13 one in these 9 minutes, from Android 14 on 7 in an hour.
 */
const val REST_SLOT_MS = 9 * 60 * 1000L
private const val HOURLY_QUOTA_SDK = 34

/** From Android 12 on the user can turn exact alarms off. */
private const val REVOCABLE_SDK = 31

/** The least time between two alarms of the widgets that count against the 7 in an hour. */
const val LOOSE_GAP_MS = 30 * 60 * 1000L

/** The guard comes this long before the alert it looks after, or sooner. */
const val GUARD_LEAD_MS = 10 * 60 * 1000L

/** How soon to try whether the phone still rests. The alarm is held back until it does not. */
const val REST_TRY_MS = 60 * 1000L

object AlarmPlanner {
  /**
   * Whether the widgets cannot be kept to the minute, with the phone at
   * [rest]: they then show nothing that counts. Exact alarms that need a
   * permission still go out each minute; those of Android 11 and earlier do not.
   */
  fun still(rest: Boolean, exact: Boolean, sdk: Int): Boolean = rest && (!exact || sdk < REVOCABLE_SDK)

  /**
   * Which alarms to set at [now], with [nextChange] the next moment a placed
   * widget must change (null when none does), [countdown] whether one counts
   * by the minute, [still] as above, [alerts] the times of the app's planned
   * alerts and [lastBackup] when the backup last came.
   *
   * With [exact] alarms allowed, one redraws the widgets on time. Where the
   * user can turn them off, doing so deletes that alarm and every planned
   * alert without a word to the app. An inexact alarm survives, so one stands
   * a little ahead of the widgets' to notice, and a guard before the alerts.
   *
   * Without exact alarms the alerts are inexact too, and share what a resting
   * phone lets through with the widgets' backup. See [loose].
   */
  fun plan(
    now: Long,
    nextChange: Long?,
    countdown: Boolean,
    exact: Boolean,
    still: Boolean,
    sdk: Int,
    alerts: List<Long>,
    lastBackup: Long = 0,
  ): AlarmPlan {
    val ahead = alerts.filter { it > now }.sorted()
    val revocable = exact && sdk >= REVOCABLE_SDK
    val guard = if (revocable) guard(now, ahead) else null
    if (nextChange == null) return AlarmPlan(null, null, guard)
    if (still) {
      val change = if (exact) clearOf(nextChange, ahead) else loose(now, nextChange, true, sdk, ahead, lastBackup)
      return AlarmPlan(
        redraw = Alarm(Timing.WINDOW, now + REST_TRY_MS),
        backup = Alarm(if (exact) Timing.EXACT else Timing.LOOSE, change),
        guard = guard,
      )
    }
    val redraw = WidgetLogic.nextRedraw(now, nextChange, countdown, exact) ?: nextChange
    if (!exact) {
      return AlarmPlan(
        redraw = Alarm(Timing.WINDOW, redraw),
        backup = Alarm(Timing.LOOSE, loose(now, nextChange, false, sdk, ahead, lastBackup)),
        guard = guard,
      )
    }
    val watch = if (countdown) COUNTDOWN_WATCH_MS else WATCH_MS
    return AlarmPlan(
      redraw = Alarm(Timing.EXACT, redraw),
      backup = if (revocable) Alarm(Timing.LOOSE, now + watch) else null,
      guard = guard,
    )
  }

  /**
   * When to ask for the inexact alarm a resting phone lets through. An alert
   * must never be late because of a widget.
   *
   * Up to Android 13 an alarm of the widgets shortly before an alert would
   * hold that alert back, and one that does not wake the phone can come at
   * any time after its own. So it takes the time of an alert: Android
   * delivers the two together. That can bring the alert forward, within the
   * hour it may be late by itself, so it has to be one that no other follows
   * in that hour, or it would hold that one back.
   *
   * From Android 14 on it is aimed ahead of the change, to find out in time
   * that the phone rests: a countdown must not run on past its prayer. From
   * then on the change itself is asked for, as a [still] widget may be late,
   * and no two are closer than [LOOSE_GAP_MS].
   */
  private fun loose(
    now: Long,
    change: Long,
    still: Boolean,
    sdk: Int,
    alerts: List<Long>,
    lastBackup: Long,
  ): Long {
    if (sdk < HOURLY_QUOTA_SDK && alerts.isNotEmpty()) {
      val from = alerts.filter { it >= change }
      return from.zipWithNext().firstOrNull { (at, next) -> next - at > LOOSE_WINDOW_MS + REST_SLOT_MS }?.first
        ?: from.lastOrNull()
        ?: change
    }
    // A clock set back would leave the last one in the future.
    val soonest = if (lastBackup <= now) lastBackup + LOOSE_GAP_MS else now
    if (still) return maxOf(change, soonest)
    val early = aim(now, change, LOOSE_WINDOW_MS)
    return if (early >= soonest) early else change
  }

  /** [at], or the time of an alert that follows it so closely that it would have to wait for its slot. */
  private fun clearOf(at: Long, alerts: List<Long>): Long =
    alerts.fold(at) { time, alert -> if (alert > time && alert - time <= REST_SLOT_MS) alert else time }

  /**
   * One alarm that wakes the phone, early enough before an alert that it can
   * still be set again after exact alarms were turned off. The alert it is for
   * is the first with the whole wait ahead of it, so each costs at most one
   * wake: an alert nearer than that was looked after by the guard before.
   */
  private fun guard(now: Long, alerts: List<Long>): Alarm? =
    alerts
      .firstOrNull { it - now > GUARD_LEAD_MS + LOOSE_WINDOW_MS }
      ?.let { Alarm(Timing.LOOSE, aim(now, it - GUARD_LEAD_MS, LOOSE_WINDOW_MS), wakes = true) }

  /**
   * The time to ask for so that an inexact alarm comes by [change], not after
   * it. Android 12 and later deliver one up to three quarters of its wait
   * late, at most [longest], and mostly at the end of that. A widget still
   * counting down to a prayer that has begun would show less than nothing left.
   */
  fun aim(now: Long, change: Long, longest: Long): Long {
    val left = change - now
    if (left <= SOONEST_MS) return change
    return now + maxOf(left * 4 / 7, left - longest)
  }

  /** Android puts off any alarm nearer than 5 seconds: closer than this there is nothing to aim. */
  private const val SOONEST_MS = 10 * 1000L
}

/** Sets [alarm] for [operation], or cancels the one set before when there is none. */
internal fun AlarmManager.put(alarm: Alarm?, operation: PendingIntent) {
  if (alarm == null) return cancel(operation)
  val type = if (alarm.wakes) AlarmManager.RTC_WAKEUP else AlarmManager.RTC
  when (alarm.timing) {
    Timing.EXACT -> setExactAndAllowWhileIdle(type, alarm.at, operation)
    // The shortest window there is: Android 12 and later make it as long as they need.
    Timing.WINDOW -> setWindow(type, alarm.at, 1, operation)
    Timing.LOOSE -> setAndAllowWhileIdle(type, alarm.at, operation)
  }
}
