package com.sbladvisory.werd.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

private const val LATIN = 1.38f
private const val ARABIC = 1.73f

/** Text sizes Android offers, with room to spare. */
private val SCALES = listOf(1f, 1.15f, 1.3f, 1.5f, 1.8f, 2f)

/** The widths a 4-cell widget has on phones, from the narrowest allowed. */
private val WIDTHS = 250..420 step 5

/** Lines about as wide as Roboto draws them. */
private class Texts(val scale: Float, val high: Float) {
  fun line(sp: Float, wide: Float, high: Float = this.high) = Line(sp, sp * scale, high, wide)

  // "Maghrib" and "Isha", "12:04" and "5:05".
  fun names(sp: Float) = listOf(1.9f, 3.7f, 3f, 1.7f, 3.8f, 2f).map { line(sp, it) }

  fun times(sp: Float) = listOf(2.1f, 2.1f, 2.7f, 2.1f, 2.1f, 2.1f).map { line(sp, it, LATIN) }

  val label = line(11f, 5.6f)
  val headline = line(22f, 7.9f)
  val countdown = line(13f, 7f)
  val date = line(11f, 16.5f)
  val place = line(11f, 6f)

  fun row(width: Int, height: Int) = WidgetFit.row(width, height, names(12f), times(14f))

  fun small(width: Int, height: Int) =
    WidgetFit.small(width, height, label, line(24f, 3.8f), line(17f, 4.4f), countdown, date)

  fun wide(width: Int, height: Int, date: Line? = this.date, place: Line? = this.place) =
    WidgetFit.wide(width, height, label, headline, countdown, names(11f), times(13f), date, place)

  // "On waking", "Morning and evening", "After prayer" and "Before sleep".
  val lists = listOf(listOf(1.4f, 3.3f), listOf(4.1f, 1.8f, 3.7f), listOf(2.5f, 3.2f), listOf(3.3f, 2.7f)).map { words(11f, it) }

  // "Time for the azkar after prayer"
  val title = words(13f, listOf(2.4f, 1.4f, 1.6f, 2.8f, 2.4f, 3.3f))

  private fun words(sp: Float, wide: List<Float>) = Words(line(sp, wide.sum() + 0.25f * (wide.size - 1)), wide, 0.25f)

  fun azkar(width: Int, height: Int) =
    WidgetFit.azkarWide(
      width,
      height,
      title = line(15f, 14f),
      detail = line(12f, 6.2f),
      names = lists,
      counts = List(4) { line(13f, 2.9f) },
      done = line(13f, 4.2f),
    )

  fun smallAzkar(width: Int, height: Int) =
    WidgetFit.azkarSmall(width, height, title, detail = line(11f, 6.2f), count = line(20f, 1.2f), total = line(11f, 1.6f))

  fun large(width: Int, height: Int) =
    WidgetFit.large(
      width,
      height,
      label = line(12f, 5.6f),
      countdown = line(12f, 7f),
      headline = line(26f, 7.9f),
      rows = List(6) { line(14f, 8.3f) },
      header = listOf(line(13f, 12f), line(12f, 9f)),
    )
}

private fun texts() = SCALES.flatMap { scale -> listOf(Texts(scale, LATIN), Texts(scale, ARABIC)) }

class WidgetFitTest {
  @Test
  fun noTimeInTheRowIsWiderThanItsCellAtAnyTextSize() {
    for (t in texts()) for (width in WIDTHS) {
      val fit = t.row(width, 80)
      val cell = (width - 16) / 6f - 2
      assertTrue("$width at ${t.scale}", fit.time * 2.7f <= cell + 0.01f)
      assertTrue("$width at ${t.scale}", fit.name * 3.8f <= cell + 0.01f)
    }
  }

  @Test
  fun theRowFitsItsHeightWithSpaceAroundTheTextsOnlyWhereThereIsRoom() {
    for (t in texts()) for (height in 40..110) {
      val fit = t.row(330, height)
      assertTrue("$height", fit.name * t.high + fit.time * LATIN + 2 * fit.padding <= height)
    }
    assertEquals(RowFit(12f, 14f, 5f), Texts(1f, LATIN).row(330, 80))
    assertEquals(0f, Texts(1f, LATIN).row(330, 44).padding)
  }

  @Test
  fun aLargerTextSizeIsKeptWhereItFits() {
    val fit = Texts(1.3f, LATIN).row(372, 100)
    assertEquals(14f * 1.3f, fit.time, 0.01f)
    // Five prayers share the space six had.
    val t = Texts(2f, LATIN)
    val five = WidgetFit.row(330, 100, t.names(12f).drop(1), t.times(14f).drop(1))
    assertTrue(five.time > t.row(330, 100).time)
  }

  @Test
  fun theWideWidgetFitsItsWidthAtAnyTextSize() {
    for (t in texts()) for (width in WIDTHS + listOf(554)) for (height in listOf(110, 117, 140, 190, 230)) {
      val fit = t.wide(width, height)
      val at = "$width x $height at ${t.scale}"
      val room = width - 32
      assertTrue(at, fit.time * 2.7f <= room / 6f - 2 + 0.01f)
      val pill = fit.countdown * 7f + 20
      if (fit.countdownOnTop) {
        assertTrue(at, fit.headline * 7.9f + 8 <= room + 0.1f)
        assertTrue(at, fit.label * 5.6f + 8 + pill <= room + 0.1f)
      } else {
        assertTrue(at, fit.headline * 7.9f + 8 + 8 + pill <= room + 0.1f)
      }
    }
  }

  @Test
  fun theWideWidgetFitsItsHeightAtAnyTextSize() {
    for (t in texts()) for (width in listOf(250, 276, 330, 554)) for (height in 110..240) {
      val fit = t.wide(width, height)
      val label = if (fit.labelAndBar) fit.label * t.high else 0f
      val pill = fit.countdown * t.high + 8
      val top =
        if (fit.countdownOnTop) maxOf(label, pill) + fit.headline * t.high
        else maxOf(label + fit.headline * t.high, pill + 4)
      val cells = fit.name * t.high + fit.time * LATIN + 10 + 6
      val rest = (if (fit.labelAndBar) 4 else 0) + if (fit.footer) fit.footerSize * t.high else 0f
      assertTrue("$width x $height at ${t.scale}", top + cells + rest <= height - 26 + 0.1f)
    }
  }

  @Test
  fun theCountdownMovesToTheLabelsLineOnlyWhereItWouldCutTheNextPrayersTime() {
    val t = Texts(1f, LATIN)
    assertFalse(t.wide(372, 190).countdownOnTop)
    assertTrue(t.wide(276, 190).countdownOnTop)
    assertEquals(22f, t.wide(276, 190).headline, 0.01f)
  }

  @Test
  fun aShortWideWidgetDropsItsFooterThenItsLabelAndBar() {
    val t = Texts(1f, ARABIC)
    assertTrue(t.wide(372, 190).footer)
    assertFalse(t.wide(372, 150).footer)
    assertTrue(t.wide(372, 150).labelAndBar)
    // On a phone held sideways, where the times used to be pushed out.
    val sideways = t.wide(554, 117)
    assertFalse(sideways.labelAndBar)
    assertTrue("${sideways.time}", sideways.time > 12f)
    // An unknown height shows everything.
    assertTrue(t.wide(372, 0).footer && t.wide(372, 0).labelAndBar)
  }

  @Test
  fun theDateIsShownWholeBeforeThePlace() {
    val t = Texts(1f, LATIN)
    // 298 dp hold the date (181) and a long place cut short; 218 dp do not.
    val long = t.line(11f, 15f)
    assertTrue(t.wide(330, 190, place = long).place)
    assertFalse(t.wide(250, 190, place = long).place)
    // In large text the date is made smaller to stay whole, though not under its own 100%.
    val large = Texts(2f, LATIN).wide(330, 240)
    assertTrue(large.footerSize * 16.5f <= 298.1f && large.footerSize >= 11f)
    assertFalse(t.wide(330, 190, date = null, place = null).footer)
    assertTrue(t.wide(330, 190, date = null).place)
  }

  @Test
  fun theSmallWidgetFitsItsSizeAtAnyTextSize() {
    for (t in texts()) for (width in 110..190 step 10) for (height in 110..220) {
      val fit = t.small(width, height)
      val at = "$width x $height at ${t.scale}"
      val room = width - 28 + 0.1f
      assertTrue(at, fit.name * 3.8f <= room && fit.time * 4.4f <= room && fit.countdown * 7f <= room)
      val lines = maxOf(fit.label * t.high, 16f) + (fit.name + fit.time + fit.countdown) * t.high
      val rest = (if (fit.bar) 10f else 0f) + if (fit.date) 6 + t.date.height else 0f
      assertTrue(at, lines + 2 + rest <= height - 28 + 0.1f)
    }
  }

  @Test
  fun aShortSmallWidgetDropsItsDateThenItsBar() {
    val latin = Texts(1f, LATIN)
    assertTrue(latin.small(150, 0).date)
    assertTrue(latin.small(150, 160).date)
    assertFalse(latin.small(150, 145).date)
    assertTrue(latin.small(150, 145).bar)
    assertFalse(latin.small(150, 115).bar)
    // Arabic lines are taller, and so are larger ones.
    assertFalse(Texts(1f, ARABIC).small(150, 160).date)
    assertTrue(Texts(1f, ARABIC).small(150, 180).date)
    assertFalse(Texts(1.3f, LATIN).small(150, 160).date)
  }

  @Test
  fun theLargeWidgetFitsItsSizeAtAnyTextSize() {
    for (t in texts()) for (width in WIDTHS + listOf(554)) for (height in 250..460 step 5) {
      val fit = t.large(width, height)
      val at = "$width x $height at ${t.scale}"
      assertTrue(at, fit.row * 8.3f + 8 <= width - 32 - 46 + 0.1f)
      assertTrue(at, fit.headline * 7.9f + 8 <= width - 32 - 28 + 0.1f)
      val panel = maxOf(fit.label, fit.countdown) * t.high + fit.headline * t.high + 26 + 12
      val header = if (fit.header) (13 + 12) * t.scale * t.high + 10 else 0f
      assertTrue(at, 32 + header + panel + 8 + 6 * (2 + fit.row * t.high) <= height + 0.1f)
    }
  }

  @Test
  fun aShortLargeWidgetDropsItsDateHeader() {
    assertTrue(Texts(1f, LATIN).large(330, 360).header)
    assertFalse(Texts(1f, LATIN).large(330, 250).header)
    assertFalse(Texts(1f, ARABIC).large(330, 330).header)
    assertTrue(Texts(1f, ARABIC).large(330, 0).header)
  }

  @Test
  fun noListNameIsBrokenOrCutInTheAzkarWidgets() {
    for (t in texts()) for (width in WIDTHS + listOf(554)) for (height in 110..230 step 5) {
      val fit = t.azkar(width, height)
      val at = "$width x $height at ${t.scale}: $fit"
      val inside = (width - 23) / fit.tiles.toFloat() - 21
      val shown = t.lists.take(fit.tiles)
      val lines = shown.maxOf { it.lines(fit.name, inside) }
      assertTrue(at, lines <= 3)
      // The count of the suggested list stays, whatever else goes.
      assertTrue(at, fit.count * 2.9f <= inside + 0.01f && fit.count > 11f)
      val top = if (fit.title) maxOf(fit.titleSize, if (fit.detail) fit.detailSize else 0f) * t.high + 10 else 0f
      val tile = 17 + (if (fit.bars) 9 else 0) + (fit.name * lines + fit.count) * t.high
      assertTrue(at, top + tile <= height - 27 + 0.1f)
      if (fit.title) assertTrue(at, fit.titleSize * 14f + (if (fit.detail) 8 + fit.detailSize * 6.2f else 0f) <= width - 32 + 0.1f)
    }
  }

  @Test
  fun theAzkarWidgetGivesUpAListRatherThanItsNamesSize() {
    val normal = Texts(1f, LATIN).azkar(330, 170)
    assertEquals(4, normal.tiles)
    assertEquals(11f, normal.name, 0.01f)
    assertTrue(normal.title && normal.bars)
    val large = Texts(2f, LATIN).azkar(276, 170)
    assertTrue("$large", large.tiles in 1..3)
    assertTrue("$large", large.name >= 0.6f * 22)
    // Twice the text size is never smaller than the text at 100% was.
    for (width in WIDTHS) for (height in 130..230 step 10) {
      assertTrue(Texts(2f, ARABIC).azkar(width, height).name >= 11f)
    }
    // An unknown size is taken as the narrowest, with everything shown.
    assertTrue(Texts(1f, LATIN).azkar(0, 0).title)
  }

  @Test
  fun aFinishedListSaysSoInWordsOnlyWhereTheyFit() {
    assertTrue(Texts(1f, LATIN).azkar(400, 170).doneWords)
    assertFalse(Texts(1f, LATIN).azkar(276, 170).doneWords)
  }

  @Test
  fun theSmallAzkarWidgetFitsItsSizeAtAnyTextSize() {
    for (t in texts()) for (width in 110..190 step 10) for (height in 110..230 step 5) {
      val fit = t.smallAzkar(width, height)
      val at = "$width x $height at ${t.scale}: $fit"
      val lines = t.title.lines(fit.title, width - 28f)
      assertTrue(at, lines <= 3)
      val detail = if (fit.detail) 2 + fit.detailSize * t.high else 0f
      assertTrue(at, (if (fit.ring) 64 else 16) + lines * fit.title * t.high + detail <= height - 28 + 0.1f)
      // The count is in the ring or in words.
      assertTrue(at, fit.ring || fit.detail)
      assertTrue(at, fit.count * 1.2f + fit.total * 1.6f <= 46.1f)
    }
    assertTrue(Texts(1f, LATIN).smallAzkar(150, 170).let { it.ring && it.detail })
  }

  @Test
  fun wordsAreBrokenOnlyBetweenThem() {
    // "Morning and evening"
    val words = Words(Line(11f, 11f, LATIN, 10f), listOf(4f, 2f, 3.5f), 0.25f)
    assertEquals(1, words.lines(10f, 100f))
    assertEquals(2, words.lines(10f, 63f))
    assertEquals(3, words.lines(10f, 41f))
    assertEquals(Int.MAX_VALUE, words.lines(10f, 39f))
  }

  @Test
  fun arabicLinesAreTallerFromAndroid15() {
    assertEquals(LATIN, FitText.lineHeight("Asr 2:38 PM", tallArabic = true))
    assertEquals(ARABIC, FitText.lineHeight("2:38 \u0645", tallArabic = true))
    assertEquals(LATIN, FitText.lineHeight("2:38 \u0645", tallArabic = false))
  }

  @Test
  fun aCountdownKeepsItsSizeFromOneMinuteToTheNext() {
    assertEquals("in 00 h 00 min", FitText.steady("in 1 h 9 min"))
    assertEquals(FitText.steady("in 1 h 10 min"), FitText.steady("in 1 h 9 min"))
    assertEquals("less than a minute", FitText.steady("less than a minute"))
  }
}
