package com.sbladvisory.werd.widgets

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF

/**
 * The progress drawings, as white pictures whose opacity carries the shape:
 * the track is faint and the fill solid. Each is tinted with one colour where
 * it is shown, so the same picture serves every colour and both modes, and a
 * widget following the phone's theme changes at once.
 */
internal object Masks {
  private const val TRACK = 0.24f
  /** Pictures cross to the launcher's process: keep them small. */
  private const val MAX_SIDE = 1600

  private fun paint(opacity: Float) =
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = android.graphics.Color.WHITE
      alpha = (opacity * 255).toInt()
    }

  private fun bitmap(width: Int, height: Int): Bitmap =
    Bitmap.createBitmap(width.coerceIn(1, MAX_SIDE), height.coerceIn(1, MAX_SIDE), Bitmap.Config.ARGB_8888)

  /** A bar filled from the start edge: the right edge in [rtl]. */
  fun bar(width: Int, height: Int, fraction: Float, rtl: Boolean): Bitmap {
    val bitmap = bitmap(width, height)
    val canvas = Canvas(bitmap)
    val right = bitmap.width.toFloat()
    val tall = bitmap.height.toFloat()
    val radius = tall / 2
    val filled = fraction.coerceIn(0f, 1f)
    if (filled < 1f) canvas.drawRoundRect(RectF(0f, 0f, right, tall), radius, radius, paint(TRACK))
    if (filled <= 0f) return bitmap
    // Never narrower than a dot, so a little progress still shows.
    val length = (right * filled).coerceAtLeast(tall.coerceAtMost(right))
    val fill = if (rtl) RectF(right - length, 0f, right, tall) else RectF(0f, 0f, length, tall)
    canvas.drawRoundRect(fill, radius, radius, paint(1f))
    return bitmap
  }

  /** A ring filled clockwise from the top. */
  fun ring(size: Int, stroke: Float, fraction: Float): Bitmap {
    val bitmap = bitmap(size, size)
    val canvas = Canvas(bitmap)
    val inset = stroke / 2
    val oval = RectF(inset, inset, bitmap.width - inset, bitmap.height - inset)
    val filled = fraction.coerceIn(0f, 1f)
    fun line(opacity: Float) =
      paint(opacity).apply {
        style = Paint.Style.STROKE
        strokeWidth = stroke
        strokeCap = Paint.Cap.ROUND
      }
    if (filled < 1f) canvas.drawOval(oval, line(TRACK))
    if (filled > 0f) canvas.drawArc(oval, -90f, 360f * filled, false, line(1f))
    return bitmap
  }
}
