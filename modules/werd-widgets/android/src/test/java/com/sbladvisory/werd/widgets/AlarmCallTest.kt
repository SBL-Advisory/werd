package com.sbladvisory.werd.widgets

import android.app.PendingIntent
import android.app.RecordingAlarmManager
import org.junit.Assert.assertEquals
import org.junit.Test

class AlarmCallTest {
  private val pending = PendingIntent::class.java.getDeclaredConstructor().apply { isAccessible = true }.newInstance()

  private fun callFor(alarm: Alarm?): String =
    RecordingAlarmManager().also { it.put(alarm, pending) }.calls.single()

  @Test
  fun eachTimingIsTheCallThatKeepsItsPromise() {
    // The two that must come in Battery Saver are the two "while idle" calls.
    assertEquals("setExactAndAllowWhileIdle RTC 5", callFor(Alarm(Timing.EXACT, 5)))
    assertEquals("setAndAllowWhileIdle RTC 5", callFor(Alarm(Timing.LOOSE, 5)))
    assertEquals("setWindow RTC 5 + 1", callFor(Alarm(Timing.WINDOW, 5)))
  }

  @Test
  fun onlyTheGuardWakesThePhone() {
    assertEquals("setAndAllowWhileIdle RTC_WAKEUP 5", callFor(Alarm(Timing.LOOSE, 5, wakes = true)))
  }

  @Test
  fun anAlarmNoLongerNeededIsCancelled() {
    assertEquals("cancel", callFor(null))
  }
}
