package com.sbladvisory.werd.heading

import android.view.Surface
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.sqrt

/** Below a tenth of normal gravity the phone is falling, and up is unknown. */
private const val MIN_GRAVITY = 0.981

/**
 * The same limit as Android's own getRotationMatrix: below it the field runs
 * straight up or down (or there is none), and north is unknown.
 */
private const val MIN_HORIZONTAL = 0.1

/**
 * Where the top of the screen points, in degrees clockwise from magnetic north,
 * or null when the sensors cannot tell.
 *
 * The sensors measure along the device's natural axes (x to its right, y to its
 * top, z out of the screen), which stay put when the screen turns. The top of
 * the screen is one of them, given by the display's [rotation]. This is what
 * getRotationMatrix, remapCoordinateSystem and getOrientation give together,
 * written out so that it runs in a unit test.
 */
fun screenHeading(gravity: FloatArray, field: FloatArray, rotation: Int): Double? {
  val (ax, ay, az) = gravity.map(Float::toDouble)
  val (mx, my, mz) = field.map(Float::toDouble)
  val g = sqrt(ax * ax + ay * ay + az * az)
  if (g < MIN_GRAVITY) return null

  // East is square to both the field and up; north is square to up and east.
  val ex = my * az - mz * ay
  val ey = mz * ax - mx * az
  val ez = mx * ay - my * ax
  val e = sqrt(ex * ex + ey * ey + ez * ez)
  if (e < MIN_HORIZONTAL) return null
  val nx = (ay * ez - az * ey) / g
  val ny = (az * ex - ax * ez) / g

  // The part of the screen's top that points east, and the part that points north.
  val (east, north) =
    when (rotation) {
      Surface.ROTATION_0 -> ey to ny
      Surface.ROTATION_90 -> ex to nx
      Surface.ROTATION_180 -> -ey to -ny
      Surface.ROTATION_270 -> -ex to -nx
      else -> return null
    }
  return (Math.toDegrees(atan2(east, north)) + 360) % 360
}

/**
 * Lets through the readings worth sending to the app: the first, any with a new
 * accuracy, and then a turn of [MIN_TURN] degrees or more, at most one in
 * [MIN_GAP_MS] milliseconds.
 */
class HeadingGate {
  private var heading = 0.0
  private var accuracy: Int? = null
  private var sentAt = 0L

  fun passes(heading: Double, accuracy: Int, now: Long): Boolean {
    val turned = abs((heading - this.heading + 540) % 360 - 180)
    val worthSending = accuracy != this.accuracy || (turned >= MIN_TURN && now - sentAt >= MIN_GAP_MS)
    if (!worthSending) return false
    this.heading = heading
    this.accuracy = accuracy
    sentAt = now
    return true
  }

  companion object {
    const val MIN_TURN = 2.0
    const val MIN_GAP_MS = 100L
  }
}
