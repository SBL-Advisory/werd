package com.sbladvisory.werd.widgets

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** How a stored snapshot's colour and transparency are read, above all one an older app wrote. */
class SnapshotAppearanceTest {
  private fun read(json: String) = SnapshotStore.parseAppearance(JSONObject(json))

  @Test
  fun drawsAnOlderSnapshotInTheDefaultColourAndSolid() {
    assertEquals(DEFAULT_APPEARANCE, read("{}"))
    assertEquals(DEFAULT_APPEARANCE, read("""{"appearance": null}"""))
    assertEquals(DEFAULT_APPEARANCE, read("""{"appearance": "teal"}"""))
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
  fun fallsBackToTheDefaultColourByColour() {
    val look = read("""{"appearance": {"light": {"card": "red", "ink": "#123456"}}}""")
    assertEquals(DEFAULT_APPEARANCE.light.card, look.light.card)
    assertEquals(0xFF123456.toInt(), look.light.ink)
    assertEquals(DEFAULT_APPEARANCE.light.accent, look.light.accent)
    assertEquals(DEFAULT_APPEARANCE.dark, look.dark)
    assertEquals(0, look.transparency)
  }

  @Test
  fun readsProgressColoursOfTheirOwn() {
    val look =
      read(
        """{"appearance": {"light": {"accent": "#0A0B0C", "onAccent": "#F0F0F0",
          "progress": "#112233", "onAccentProgress": "#445566"}}}""",
      )
    assertEquals(0xFF112233.toInt(), look.light.progress)
    assertEquals(0xFF445566.toInt(), look.light.onAccentProgress)
  }

  @Test
  fun drawsTheProgressOfAnOlderSnapshotInItsOwnAccent() {
    // The app before progress colours wrote none: the bars stay as they were
    // drawn, in the snapshot's accent, not in the default colour's turquoise.
    val look = read("""{"appearance": {"light": {"accent": "#0A0B0C", "onAccent": "#F0F0F0"}}}""")
    assertEquals(0xFF0A0B0C.toInt(), look.light.progress)
    assertEquals(0xFFF0F0F0.toInt(), look.light.onAccentProgress)
    // A mode the snapshot does not hold at all is the default's, whole.
    assertEquals(DEFAULT_APPEARANCE.dark.progress, look.dark.progress)
  }

  @Test
  fun drawsAnUnreadableProgressColourInTheSnapshotsAccent() {
    val look = read("""{"appearance": {"light": {"accent": "#0A0B0C", "progress": "teal"}}}""")
    assertEquals(0xFF0A0B0C.toInt(), look.light.progress)
  }

  @Test
  fun givesTheAzkarSnapshotTheLookOfThePrayerSnapshot() {
    // The background task writes only the prayer snapshot: the azkar widgets
    // follow it, and keep everything else they hold.
    val prayer = """{"appearance": {"light": {"accent": "#1C3799"}, "transparency": 20}}"""
    val azkar = """{"version": 1, "rtl": true, "appearance": {"light": {"accent": "#0F5B45"}, "transparency": 0}}"""
    val changed = JSONObject(SnapshotStore.withAppearanceOf(azkar, prayer)!!)
    assertEquals(read(prayer), SnapshotStore.parseAppearance(changed))
    assertEquals(1, changed.getInt("version"))
    assertEquals(true, changed.getBoolean("rtl"))
    // An azkar snapshot from before colours takes the look too.
    val older = JSONObject(SnapshotStore.withAppearanceOf("""{"version": 1}""", prayer)!!)
    assertEquals(read(prayer), SnapshotStore.parseAppearance(older))
  }

  @Test
  fun leavesTheAzkarSnapshotAloneWhenThereIsNoLookToGive() {
    val azkar = """{"version": 1, "appearance": {"transparency": 20}}"""
    // Already the same look, a prayer snapshot from before colours, or one that cannot be read.
    assertNull(SnapshotStore.withAppearanceOf(azkar, """{"appearance": {"transparency": 20}}"""))
    assertNull(SnapshotStore.withAppearanceOf(azkar, """{"names": {}}"""))
    assertNull(SnapshotStore.withAppearanceOf(azkar, "not json"))
    assertNull(SnapshotStore.withAppearanceOf("not json", """{"appearance": {"transparency": 40}}"""))
  }

  @Test
  fun keepsTransparencyInRange() {
    assertEquals(100, read("""{"appearance": {"transparency": 250}}""").transparency)
    assertEquals(0, read("""{"appearance": {"transparency": -5}}""").transparency)
    assertEquals(0, read("""{"appearance": {"transparency": "x"}}""").transparency)
  }

  private fun prayer(extra: String) =
    SnapshotStore.parse(
      JSONObject(
        """{"version":1,"rtl":false,"theme":"system","place":"Cairo","days":[]$extra,"labels":{"next":"","until":"",
          "since":"","lessThanMinute":"","hourUnit":"","minuteUnit":"","passed":"","now":"","stale":""}}"""
      )
    )!!

  @Test
  fun showsSunriseUnlessTheSnapshotSaysNot() {
    assertTrue("an older app wrote no such field", prayer("").showSunrise)
    assertTrue(prayer(""","showSunrise":true""").showSunrise)
    assertFalse(prayer(""","showSunrise":false""").showSunrise)
  }
}
