package com.sbladvisory.werd.widgets

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

/** How a stored snapshot's colour and transparency are read, above all one an older app wrote. */
class SnapshotAppearanceTest {
  private fun read(json: String) = SnapshotStore.parseAppearance(JSONObject(json))

  @Test
  fun drawsAnOlderSnapshotInGreenAndSolid() {
    assertEquals(GREEN, read("{}"))
    assertEquals(GREEN, read("""{"appearance": null}"""))
    assertEquals(GREEN, read("""{"appearance": "teal"}"""))
  }

  @Test
  fun readsTheChosenColoursAndTransparency() {
    val look =
      read(
        """{"appearance": {"light": {"card": "#010203", "accent": "#0A0B0C"},
          "dark": {"ink": "#FFFFFF"}, "transparency": 40}}""",
      )
    assertEquals(0xFF010203.toInt(), look.light.card)
    assertEquals(0xFF0A0B0C.toInt(), look.light.accent)
    assertEquals(0xFFFFFFFF.toInt(), look.dark.ink)
    assertEquals(40, look.transparency)
    assertEquals(102 + 51, look.backgroundAlpha)
  }

  @Test
  fun fallsBackToGreenColourByColour() {
    val look = read("""{"appearance": {"light": {"card": "red", "ink": "#123456"}}}""")
    assertEquals(GREEN.light.card, look.light.card)
    assertEquals(0xFF123456.toInt(), look.light.ink)
    assertEquals(GREEN.light.accent, look.light.accent)
    assertEquals(GREEN.dark, look.dark)
    assertEquals(0, look.transparency)
  }

  @Test
  fun keepsTransparencyInRange() {
    assertEquals(100, read("""{"appearance": {"transparency": 250}}""").transparency)
    assertEquals(0, read("""{"appearance": {"transparency": -5}}""").transparency)
    assertEquals(0, read("""{"appearance": {"transparency": "x"}}""").transparency)
  }
}
