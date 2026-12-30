package com.sbladvisory.werd.widgets

import android.content.Context
import android.content.res.Configuration
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.fonts.FontStyle
import android.os.Build
import android.util.TypedValue
import android.widget.RemoteViews

/** Measures a widget's texts as this phone draws them, for [WidgetFit]. */
internal class TextLines(context: Context) {
  private val metrics = context.resources.displayMetrics
  /** What the phone's "Bold text" setting adds to every weight, from Android 12 on. */
  private val bolder =
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) 0
    else context.resources.configuration.fontWeightAdjustment.takeIf { it != Configuration.FONT_WEIGHT_ADJUSTMENT_UNDEFINED } ?: 0
  private val paint = Paint().apply { textSize = MEASURED_AT }

  /** [text] in [face], [sp] large. */
  fun line(text: String, sp: Float, face: Typeface = Typeface.DEFAULT): Line = line(sp, text to face)

  /** [texts] beside each other, each in its own typeface. */
  fun line(sp: Float, vararg texts: Pair<String, Typeface>): Line =
    Line(
      sp,
      dp(sp),
      texts.maxOf { FitText.lineHeight(it.first, tallArabic) },
      texts.sumOf { wide(it.first, it.second).toDouble() }.toFloat(),
    )

  /** [text], which may take more than one line. */
  fun words(text: String, sp: Float, face: Typeface = Typeface.DEFAULT): Words =
    Words(line(text, sp, face), text.split(" ").map { wide(it, face) }, wide(" ", face))

  private fun wide(text: String, face: Typeface): Float {
    paint.typeface = drawn(face)
    // A little more than measured: the launcher rounds each letter to whole pixels.
    return paint.measureText(text) / MEASURED_AT * 1.05f
  }

  /** [face] as a TextView draws it, with that setting on or off. */
  private fun drawn(face: Typeface): Typeface {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || bolder == 0) return face
    val weight = (face.weight + bolder).coerceIn(FontStyle.FONT_WEIGHT_MIN, FontStyle.FONT_WEIGHT_MAX)
    return Typeface.create(face, weight, face.isItalic)
  }

  private fun dp(sp: Float): Float = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, metrics) / metrics.density

  companion object {
    private const val MEASURED_AT = 100f

    val LIGHT: Typeface = Typeface.create("sans-serif-light", Typeface.NORMAL)
    val MEDIUM: Typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)

    /** From Android 15 the system's Arabic font has taller lines. */
    private val tallArabic = Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM
  }
}

/** Sets a size worked out by [WidgetFit]. In dp: the phone's text size is already in it. */
internal fun RemoteViews.setSize(id: Int, dp: Float) = setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_DIP, dp)

object FitText {
  /** The height of one line of [text] for each dp of its size, with the space Android leaves above and below. */
  fun lineHeight(text: String, tallArabic: Boolean): Float =
    if (tallArabic && text.any { it in '\u0600'..'\u06FF' }) 1.73f else 1.38f

  /**
   * [text] with the widest digits, and two of them where it has one: a
   * countdown sized for this keeps its size from one minute to the next.
   */
  fun steady(text: String): String = NUMBER.replace(text) { "0".repeat(maxOf(it.value.length, 2)) }

  private val NUMBER = Regex("\\d+")
}
