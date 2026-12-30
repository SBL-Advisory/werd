package com.sbladvisory.werd.heading

import android.view.Surface
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A point in the world: east, north, up. */
private class World(val east: Double, val north: Double, val up: Double) {
  fun dot(o: World) = east * o.east + north * o.north + up * o.up

  operator fun times(k: Double) = World(east * k, north * k, up * k)

  operator fun plus(o: World) = World(east + o.east, north + o.north, up + o.up)
}

/** What an accelerometer at rest measures: straight up. */
private val GRAVITY = World(0.0, 0.0, 9.81)

/** A magnetic field pointing north and down, as in the northern half of the world. */
private val FIELD = World(0.0, 30.0, -35.0)

/**
 * Sensor values for a phone whose own top points to [heading], raised by
 * [pitch] and then tilted to its right by [roll], all in degrees.
 */
private fun sensors(heading: Double, pitch: Double = 0.0, roll: Double = 0.0): Pair<FloatArray, FloatArray> {
  val h = Math.toRadians(heading)
  val p = Math.toRadians(pitch)
  val r = Math.toRadians(roll)
  val flatRight = World(cos(h), -sin(h), 0.0)
  val y = World(sin(h) * cos(p), cos(h) * cos(p), sin(p))
  val face = World(-sin(h) * sin(p), -cos(h) * sin(p), cos(p))
  val x = flatRight * cos(r) + face * -sin(r)
  val z = flatRight * sin(r) + face * cos(r)
  fun read(v: World) = floatArrayOf(v.dot(x).toFloat(), v.dot(y).toFloat(), v.dot(z).toFloat())
  return read(GRAVITY) to read(FIELD)
}

private fun assertHeading(expected: Double, actual: Double?) {
  assertNotNull(actual)
  val off = abs((actual!! - expected + 540) % 360 - 180)
  assertTrue("expected $expected, was $actual", off < 0.01)
}

class HeadingTest {
  @Test
  fun readsTheTopOfAnUprightScreen() {
    for (heading in listOf(0.0, 45.0, 90.0, 172.0, 270.0, 359.0)) {
      val (gravity, field) = sensors(heading)
      assertHeading(heading, screenHeading(gravity, field, Surface.ROTATION_0))
    }
  }

  @Test
  fun followsTheScreenWhenItIsTurned() {
    // The device's own top points to 100 degrees throughout. Turned a quarter
    // to the left (ROTATION_90), the top of the screen is the device's right side.
    val (gravity, field) = sensors(100.0)
    assertHeading(100.0, screenHeading(gravity, field, Surface.ROTATION_0))
    assertHeading(190.0, screenHeading(gravity, field, Surface.ROTATION_90))
    assertHeading(280.0, screenHeading(gravity, field, Surface.ROTATION_180))
    assertHeading(10.0, screenHeading(gravity, field, Surface.ROTATION_270))
  }

  @Test
  fun holdsWhenTheScreenIsRaisedTowardTheUser() {
    val (gravity, field) = sensors(heading = 58.0, pitch = 50.0)
    assertHeading(58.0, screenHeading(gravity, field, Surface.ROTATION_0))
    // A tablet on its side: the device's left edge is down, its right side up.
    val (sideGravity, sideField) = sensors(heading = 58.0, roll = -50.0)
    assertHeading(148.0, screenHeading(sideGravity, sideField, Surface.ROTATION_90))
    val (otherGravity, otherField) = sensors(heading = 58.0, roll = 50.0)
    assertHeading(328.0, screenHeading(otherGravity, otherField, Surface.ROTATION_270))
  }

  @Test
  fun saysNothingWhenTheSensorsCannotTell() {
    val (gravity, field) = sensors(30.0)
    assertNull(screenHeading(floatArrayOf(0f, 0f, 0.1f), field, Surface.ROTATION_0))
    assertNull(screenHeading(gravity, floatArrayOf(0f, 0f, -45f), Surface.ROTATION_0))
    assertNull(screenHeading(gravity, floatArrayOf(0f, 0f, 0f), Surface.ROTATION_0))
    assertNull(screenHeading(gravity, field, 7))
  }

  @Test
  fun sendsTheFirstReadingAtOnce() {
    // A phone lying still, facing north, is a reading too.
    assertTrue(HeadingGate().passes(0.0, 3, 0))
  }

  @Test
  fun sendsTurnsOfTwoDegreesAtMostTenTimesASecond() {
    val gate = HeadingGate()
    assertTrue(gate.passes(359.0, 3, 1000))
    assertFalse(gate.passes(0.5, 3, 2000))
    assertFalse(gate.passes(1.5, 3, 1050))
    assertTrue(gate.passes(1.5, 3, 1100))
    assertFalse(gate.passes(1.5, 3, 5000))
  }

  @Test
  fun sendsAChangeOfAccuracyAtOnce() {
    val gate = HeadingGate()
    assertTrue(gate.passes(10.0, 3, 1000))
    assertTrue(gate.passes(10.0, 0, 1001))
    assertFalse(gate.passes(10.0, 0, 1002))
    assertEquals(2.0, HeadingGate.MIN_TURN, 0.0)
  }
}
