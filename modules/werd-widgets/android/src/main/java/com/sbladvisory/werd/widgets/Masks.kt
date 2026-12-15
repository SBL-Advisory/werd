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
  private const val DIM = 0.45f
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
    part(canvas, 0f, bitmap.width.toFloat(), bitmap.height.toFloat(), fraction, 1f, rtl)
    return bitmap
  }

  /** Equal parts side by side with [gap] between them, the first at the start edge. */
  fun segments(width: Int, height: Int, gap: Int, parts: List<SegmentFill>, rtl: Boolean): Bitmap {
    val bitmap = bitmap(width, height)
    if (parts.isEmpty()) return bitmap
    val canvas = Canvas(bitmap)
    val each = (bitmap.width - gap * (parts.size - 1)).toFloat() / parts.size
    parts.forEachIndexed { i, segment ->
      val slot = if (rtl) parts.size - 1 - i else i
      val left = slot * (each + gap)
      part(canvas, left, left + each, bitmap.height.toFloat(), segment.fraction, if (segment.dim) DIM else 1f, rtl)
    }
    return bitmap
  }

  private fun part(canvas: Canvas, left: Float, right: Float, height: Float, fraction: Float, opacity: Float, rtl: Boolean) {
    val radius = height / 2
    val filled = fraction.coerceIn(0f, 1f)
    if (filled < 1f) canvas.drawRoundRect(RectF(left, 0f, right, height), radius, radius, paint(TRACK))
    if (filled <= 0f) return
    // Never narrower than a dot, so a little progress still shows.
    val length = ((right - left) * filled).coerceAtLeast(height.coerceAtMost(right - left))
    val fill = if (rtl) RectF(right - length, 0f, right, height) else RectF(left, 0f, left + length, height)
    canvas.drawRoundRect(fill, radius, radius, paint(opacity))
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
