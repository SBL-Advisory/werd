package com.sbladvisory.werd.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AppearanceTest {
  @Test
  fun fadesOnlyTheBackgroundFromSolidToClear() {
    assertEquals(255, DEFAULT_APPEARANCE.backgroundAlpha)
    assertEquals(128, DEFAULT_APPEARANCE.copy(transparency = 50).backgroundAlpha)
    assertEquals(0, DEFAULT_APPEARANCE.copy(transparency = 100).backgroundAlpha)
    // Out of range, as a damaged snapshot might hold.
    assertEquals(255, DEFAULT_APPEARANCE.copy(transparency = -20).backgroundAlpha)
    assertEquals(0, DEFAULT_APPEARANCE.copy(transparency = 300).backgroundAlpha)
  }

  @Test
  fun givesTheSmallWidgetsTheCardsTextPastHalfClear() {
    assertFalse(DEFAULT_APPEARANCE.clear)
    assertFalse(DEFAULT_APPEARANCE.copy(transparency = 50).clear)
    assertTrue(DEFAULT_APPEARANCE.copy(transparency = 55).clear)
  }

  @Test
  fun readsSixDigitHexColoursOnly() {
    assertEquals(0xFF0F5B45.toInt(), parseHexColor("#0F5B45"))
    assertEquals(0xFFFFFFFF.toInt(), parseHexColor("#ffffff"))
    assertNull(parseHexColor(null))
    assertNull(parseHexColor(""))
    assertNull(parseHexColor("0F5B45"))
    assertNull(parseHexColor("#0F5B4"))
    assertNull(parseHexColor("#GG5B45"))
    assertNull(parseHexColor("#800F5B45"))
    assertNull(parseHexColor("#-12345"))
    assertNull(parseHexColor("#+12345"))
  }

  @Test
  fun showsATickAloneInANarrowAzkarTile() {
    assertTrue(WidgetFit.azkarTileShowsDone(0))
    assertTrue(WidgetFit.azkarTileShowsDone(380))
    assertFalse(WidgetFit.azkarTileShowsDone(330))
  }

  @Test
  fun dropsLinesFromAShortWidget() {
    // Unknown height: everything is shown.
    assertTrue(WidgetFit.smallShowsDate(0))
    assertTrue(WidgetFit.smallShowsDate(170))
    assertFalse(WidgetFit.smallShowsDate(130))
    assertTrue(WidgetFit.smallShowsBar(130))
    assertFalse(WidgetFit.smallShowsBar(110))
    assertFalse(WidgetFit.wideShowsFooter(120))
    assertTrue(WidgetFit.wideShowsFooter(170))
    assertTrue(WidgetFit.rowPadsCells(0))
    assertTrue(WidgetFit.rowPadsCells(80))
    assertFalse(WidgetFit.rowPadsCells(50))
    assertFalse(WidgetFit.largeShowsHeader(250))
    assertTrue(WidgetFit.largeShowsHeader(360))
  }
}
