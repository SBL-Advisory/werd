package com.sbladvisory.werd.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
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
  fun givesTheSmallWidgetsTheCardsTextSoonerInLightMode() {
    // Light text over a pale wallpaper is the first to be lost.
    val onAccent = { transparency: Int ->
      DEFAULT_APPEARANCE.copy(transparency = transparency).let { it.onAccent(it.light) to it.onAccent(it.dark) }
    }
    assertEquals(true to true, onAccent(0))
    assertEquals(true to true, onAccent(30))
    assertEquals(false to true, onAccent(35))
    assertEquals(false to true, onAccent(50))
    assertEquals(false to false, onAccent(55))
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
}
