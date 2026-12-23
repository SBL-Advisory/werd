package com.sbladvisory.werd.widgets

/**
 * One mode of the widgets' colour, as ARGB colours: see
 * src/features/widgets/domain/appearance.ts, which holds the colours.
 */
data class Tones(
  /** The ground of the wide and large widgets. */
  val card: Int,
  /** The hairline around the card. */
  val border: Int,
  val ink: Int,
  val muted: Int,
  /** The ground of the small widgets, the next-prayer panel and the suggested list. */
  val accent: Int,
  val onAccent: Int,
  /** Labels on the accent. */
  val onAccentMuted: Int,
  /** Behind the countdown and the next prayer's row. */
  val soft: Int,
  /** A daily list's tile. */
  val tile: Int,
  /** The fill of a progress bar on the card or on a tile. */
  val progress: Int,
  /** The fill of a progress bar or ring on the accent. */
  val onAccentProgress: Int,
)

/** The look the user chose for every widget: a colour in both modes and how clear the background is. */
data class Appearance(
  val light: Tones,
  val dark: Tones,
  /** In percent: 0 is solid, 100 is clear. */
  val transparency: Int = 0,
) {
  /** The opacity of a widget's own background, 0 to 255. Text and highlighted pieces stay solid. */
  val backgroundAlpha: Int
    get() = ((100 - transparency.coerceIn(0, 100)) * 255 + 50) / 100

  /**
   * Past [CLEAR_FROM] the accent ground of a small widget is too faint to
   * carry its light text, so the small widgets take the card's ground and
   * text colours: a faint ground and its text stay a pair made to be read.
   */
  val clear: Boolean
    get() = transparency > CLEAR_FROM
}

const val CLEAR_FROM = 50

private val HEX_COLOR = Regex("#[0-9A-Fa-f]{6}")

/** "#RRGGBB" as an opaque colour, or null when it is not one. */
fun parseHexColor(hex: String?): Int? {
  if (hex == null || !HEX_COLOR.matches(hex)) return null
  val rgb = hex.substring(1).toInt(16)
  return rgb or (0xFF shl 24)
}

private fun tones(
  card: String,
  border: String,
  ink: String,
  muted: String,
  accent: String,
  onAccent: String,
  onAccentMuted: String,
  soft: String,
  tile: String,
  progress: String,
  onAccentProgress: String,
) =
  Tones(
    card = parseHexColor(card)!!,
    border = parseHexColor(border)!!,
    ink = parseHexColor(ink)!!,
    muted = parseHexColor(muted)!!,
    accent = parseHexColor(accent)!!,
    onAccent = parseHexColor(onAccent)!!,
    onAccentMuted = parseHexColor(onAccentMuted)!!,
    soft = parseHexColor(soft)!!,
    tile = parseHexColor(tile)!!,
    progress = parseHexColor(progress)!!,
    onAccentProgress = parseHexColor(onAccentProgress)!!,
  )

/**
 * Cobalt, solid: the default widget colour, which is the app's own palette
 * (src/theme/colors.ts). Used with no snapshot, and with one an older app
 * wrote, which names no colour. A Jest test keeps it the same as the palette
 * in src/features/widgets/domain/appearance.ts.
 */
val DEFAULT_APPEARANCE =
  Appearance(
    light =
      tones(
        card = "#FFFFFF",
        border = "#D3DBE4",
        ink = "#13205A",
        muted = "#525E88",
        accent = "#1C3799",
        onAccent = "#F4F7FB",
        onAccentMuted = "#C5D0F2",
        soft = "#E3E9EF",
        tile = "#E3E9EF",
        progress = "#0E8C86",
        onAccentProgress = "#62DBD2",
      ),
    dark =
      tones(
        card = "#141F4C",
        border = "#25336C",
        ink = "#EEF2F8",
        muted = "#A6B1D3",
        accent = "#EEF2F8",
        onAccent = "#0C1434",
        onAccentMuted = "#46527E",
        soft = "#1D2B64",
        tile = "#1D2B64",
        progress = "#4FD1C7",
        onAccentProgress = "#0E8C86",
      ),
  )

/**
 * How much of a widget fits at a height in dp, as the launcher reports it
 * (0 when it does not). A short widget drops its least needed lines instead
 * of cutting the bottom one off.
 */
object WidgetFit {
  fun smallShowsDate(height: Int): Boolean = height == 0 || height >= 140

  fun smallShowsBar(height: Int): Boolean = height == 0 || height >= 120

  fun wideShowsFooter(height: Int): Boolean = height == 0 || height >= 150

  /** On a short row the names and times take the whole height, without space around them. */
  fun rowPadsCells(height: Int): Boolean = height == 0 || height >= 56

  fun largeShowsHeader(height: Int): Boolean = height == 0 || height >= 320

  /** A finished list's tile has room for its words beside the tick; a narrow one shows the tick alone. */
  fun azkarTileShowsDone(width: Int): Boolean = width == 0 || width >= 370
}
