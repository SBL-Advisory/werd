package com.sbladvisory.werd.widgets

/**
 * One line of a widget's text as the fitting sees it: its size in the layout
 * ([sp]), the size it asks for in dp, which has the phone's text size in it,
 * and how high and how wide the line is for each dp of its size.
 */
data class Line(val sp: Float, val size: Float, val high: Float, val wide: Float) {
  val height: Float
    get() = size * high

  val width: Float
    get() = size * wide

  /** At most as large as at a text size of [scale], where 1 is 100%. */
  fun atMost(scale: Float): Line = copy(size = minOf(size, sp * scale))

  /** Smaller where it must be to fit [room] dp of width. */
  fun within(room: Float): Line = if (width <= room) this else copy(size = room.coerceAtLeast(0f) / wide)
}

/**
 * A text that may take more than one line, broken only between its words:
 * [line] is all of it on one, [words] and [space] are how wide each word and a
 * space are for each dp of its size.
 */
data class Words(val line: Line, val words: List<Float>, val space: Float) {
  /** How many lines it takes in [room] at [size]. More than any widget has when a word is wider than that. */
  fun lines(size: Float, room: Float): Int {
    var lines = 1
    var used = 0f
    for (word in words) {
      if (word * size > room) return Int.MAX_VALUE
      val next = if (used == 0f) word else used + space + word
      if (next * size <= room) {
        used = next
      } else {
        lines++
        used = word
      }
    }
    return lines
  }
}

/** The one-row widget: one size for the names, one for the times, and the space above and below them, in dp. */
data class RowFit(val name: Float, val time: Float, val padding: Float)

/** The small widget: which lines it shows, and their sizes in dp. */
data class SmallFit(
  val bar: Boolean,
  val date: Boolean,
  val label: Float,
  val name: Float,
  val time: Float,
  val countdown: Float,
)

/** The wide widget: which lines it shows, where the countdown stands, and the sizes in dp. */
data class WideFit(
  /** The countdown stands at the end of the label's line: the next prayer's line needs the whole width. */
  val countdownOnTop: Boolean,
  /** The label above the next prayer, and the bar. */
  val labelAndBar: Boolean,
  val footer: Boolean,
  /** The place, at the end of the footer. The date beside it comes first. */
  val place: Boolean,
  val label: Float,
  val headline: Float,
  val countdown: Float,
  val name: Float,
  val time: Float,
  val footerSize: Float,
)

/** The large widget: whether it shows its date header, and the sizes in dp. */
data class LargeFit(
  val header: Boolean,
  val label: Float,
  val countdown: Float,
  val headline: Float,
  val row: Float,
)

/** The small azkar widget: which parts it shows, and the sizes in dp. */
data class AzkarSmallFit(
  val ring: Boolean,
  val detail: Boolean,
  val title: Float,
  val detailSize: Float,
  val count: Float,
  val total: Float,
)

/** The wide azkar widget: which parts it shows, how many lists, and the sizes in dp. */
data class AzkarWideFit(
  val title: Boolean,
  /** The count at the end of the title's line, which the suggested list's tile has too. */
  val detail: Boolean,
  val bars: Boolean,
  /** How many of the lists have a tile, the suggested one first. */
  val tiles: Int,
  /** Whether a finished list says so in words. With no room for them it has its tick alone. */
  val doneWords: Boolean,
  val titleSize: Float,
  val detailSize: Float,
  val name: Float,
  val count: Float,
)

/**
 * How much of a widget fits its size, and how large its texts can be. The
 * sizes come from the launcher, in dp, 0 where it does not say. A widget with
 * too little room leaves out its least needed line, and then makes its texts
 * smaller. A time is never left to be cut: with its last digit gone it is a
 * wrong time. The numbers for the space around the texts are those of the
 * layouts: change the two together.
 */
object WidgetFit {
  /** The narrowest a widget can be made (minResizeWidth), for a launcher that does not say. */
  private const val NARROWEST = 250f
  private const val NARROWEST_SMALL = 110f

  /** A shorter piece of a place name than this says nothing. */
  private const val LEAST_PLACE = 48f

  /** The smallest text size to try, and the steps down to it. */
  private const val LEAST_SCALE = 0.3f
  private const val STEP = 0.02f

  fun row(width: Int, height: Int, names: List<Line>, times: List<Line>): RowFit {
    val cell = cellWidth(widthOr(width, NARROWEST) - 16f, names.size)
    val name = alike(names).within(cell)
    val time = alike(times).within(cell)
    val room = heightOr(height) - 2f
    // On a short row the names and times take the whole height, without space around them.
    val padding = if (name.height + time.height + 10f <= room) 5f else 0f
    val scale = largest { name.atMost(it).height + time.atMost(it).height <= room - 2 * padding }
    return RowFit(name.atMost(scale).size, time.atMost(scale).size, padding)
  }

  fun small(width: Int, height: Int, label: Line, name: Line, time: Line, countdown: Line, date: Line?): SmallFit {
    val room = widthOr(width, NARROWEST_SMALL) - 28f
    val top = label.within(room - 16f)
    val lines = listOf(name, time, countdown).map { it.within(room) }
    val left = heightOr(height) - 28f - 2f
    fun texts(scale: Float) =
      maxOf(top.atMost(scale).height, 16f) + lines.sumOf { it.atMost(scale).height.toDouble() }.toFloat()
    val whole = texts(Float.MAX_VALUE)
    val showsDate = date != null && whole + 10f + 6f + date.height <= left
    val showsBar = showsDate || whole + 10f <= left
    val scale = largest { texts(it) <= left - if (showsBar) 10f else 0f }
    return SmallFit(
      bar = showsBar,
      date = showsDate,
      label = top.atMost(scale).size,
      name = lines[0].atMost(scale).size,
      time = lines[1].atMost(scale).size,
      countdown = lines[2].atMost(scale).size,
    )
  }

  /**
   * [headline] is the next prayer's name and time as one line, without the
   * space between them.
   */
  fun wide(
    width: Int,
    height: Int,
    label: Line,
    headline: Line,
    countdown: Line,
    names: List<Line>,
    times: List<Line>,
    date: Line?,
    place: Line?,
  ): WideFit {
    val room = widthOr(width, NARROWEST) - 32f
    val left = heightOr(height) - 26f
    val cell = cellWidth(room, names.size)
    val name = alike(names).within(cell)
    val time = alike(times).within(cell)
    val footer = maxOf(date?.height ?: 0f, place?.height ?: 0f)

    /** One way to set out the widget, with its texts as large as they fit side by side. */
    class Setting(val onTop: Boolean, val labelAndBar: Boolean, val label: Line, val headline: Line, val countdown: Line) {
      /** The height it takes with its texts [scale] large. */
      fun height(scale: Float): Float {
        val labelHeight = if (labelAndBar) label.atMost(scale).height else 0f
        val headHeight = headline.atMost(scale).height
        val pill = countdown.atMost(scale).height + 8f
        val top = if (onTop) maxOf(labelHeight, pill) + headHeight else maxOf(labelHeight + headHeight, pill + 4f)
        // The bar, and the space above and around the cells' texts.
        val between = (if (labelAndBar) 4f else 0f) + 6f + 10f
        return top + between + name.atMost(scale).height + time.atMost(scale).height
      }

      /** How large its texts are with no footer. */
      val scale = largest { height(it) <= left }

      /** The size of its smallest text, for choosing between two settings: 1 is as in the layout. */
      val worst = listOf(headline, countdown).minOf { it.atMost(scale).size / it.sp }.coerceAtMost(scale)
    }

    val besideRoom = room - 8f - 28f
    val besideScale = largest { headline.atMost(it).width + countdown.atMost(it).width <= besideRoom }
    fun beside(labelAndBar: Boolean) =
      Setting(false, labelAndBar, label, headline.atMost(besideScale), countdown.atMost(besideScale))

    val whole = headline.width + countdown.width <= besideRoom
    var setting =
      if (whole) {
        beside(labelAndBar = true)
      } else {
        val (labelOnTop, countdownOnTop) = share(label, countdown, room - 28f)
        Setting(true, true, labelOnTop, headline.within(room - 8f), countdownOnTop)
      }
    val showsFooter = footer > 0f && setting.height(Float.MAX_VALUE) + 6f + footer <= left
    if (setting.height(Float.MAX_VALUE) > left) {
      // Sideways the widget is short but wide, so the countdown goes beside
      // the next prayer where that leaves the texts larger. The label and the
      // bar go only where the texts would be smaller than at 100%.
      beside(labelAndBar = true).let { if (it.worst > setting.worst) setting = it }
      beside(labelAndBar = false).let { if (setting.worst < 1f && it.worst > setting.worst) setting = it }
    }

    // The date keeps its whole line as long as that leaves it at its 100% size.
    val dateLine = date?.let { it.copy(size = maxOf(it.within(room).size, minOf(it.size, it.sp))) }
    val footerSize = dateLine?.size ?: place?.size ?: label.size
    val placeRoom = room - (dateLine?.width ?: 0f) - 23f
    val scale = setting.scale
    return WideFit(
      countdownOnTop = setting.onTop,
      labelAndBar = setting.labelAndBar,
      footer = showsFooter,
      place = place != null && placeRoom >= minOf(place.copy(size = footerSize).width, LEAST_PLACE),
      label = setting.label.atMost(scale).size,
      headline = setting.headline.atMost(scale).size,
      countdown = setting.countdown.atMost(scale).size,
      name = name.atMost(scale).size,
      time = time.atMost(scale).size,
      footerSize = footerSize,
    )
  }

  /**
   * [headline] and [rows] are a name and its time as one line, without the
   * space between them: the next prayer's, and each row's. [header] holds the
   * lines of the date header.
   */
  fun large(
    width: Int,
    height: Int,
    label: Line,
    countdown: Line,
    headline: Line,
    rows: List<Line>,
    header: List<Line>,
  ): LargeFit {
    val room = widthOr(width, NARROWEST) - 32f
    val (top, count) = share(label, countdown, room - 28f - 8f)
    val head = headline.within(room - 28f - 8f)
    val row = alike(rows).within(room - 46f - 8f)
    fun texts(scale: Float) =
      maxOf(top.atMost(scale).height, count.atMost(scale).height) +
        head.atMost(scale).height +
        rows.size * maxOf(row.atMost(scale).height, 16f)
    // The panel's padding and bar, the space under it, and the space between the rows.
    val left = heightOr(height) - 32f - 26f - 12f - 8f - rows.size * 2f
    val headerHeight = header.sumOf { it.height.toDouble() }.toFloat() + 10f
    val showsHeader = header.isNotEmpty() && texts(Float.MAX_VALUE) + headerHeight <= left
    val scale = largest { texts(it) <= left }
    return LargeFit(
      header = showsHeader,
      label = top.atMost(scale).size,
      countdown = count.atMost(scale).size,
      headline = head.atMost(scale).size,
      row = row.atMost(scale).size,
    )
  }

  /**
   * The small azkar widget. The ring holds the count, so the line with the
   * count in words goes first. Where the ring would leave the title too small
   * to read, that line stands in for the ring.
   */
  fun azkarSmall(width: Int, height: Int, title: Words, detail: Line, count: Line, total: Line): AzkarSmallFit {
    val room = widthOr(width, NARROWEST_SMALL) - 28f
    val left = heightOr(height) - 28f
    val (inRing, afterIt) = share(count, total, 46f)
    fun setting(ring: Boolean, showsDetail: Boolean): AzkarSmallFit {
      val under = left - (if (ring) 64f else 16f) - if (showsDetail) 2f else 0f
      val words = detail.within(room)
      val scale =
        largest {
          val size = wrapped(title.line.atMost(it).size, listOf(title), room)
          val lines = title.lines(size, room)
          size * title.line.high * lines + (if (showsDetail) words.atMost(it).height else 0f) <= under
        }
      return AzkarSmallFit(
        ring = ring,
        detail = showsDetail,
        title = wrapped(title.line.atMost(scale).size, listOf(title), room),
        detailSize = words.atMost(scale).size,
        count = inRing.size,
        total = afterIt.size,
      )
    }
    val settings = listOf(setting(true, true), setting(true, false), setting(false, true))
    return settings.firstOrNull { it.title >= readable(title.line) && (!it.detail || it.detailSize >= readable(detail)) }
      ?: settings.maxBy { it.title }
  }

  /**
   * The wide azkar widget. [names] and [counts] are the lists', the suggested
   * one first; a finished list's count is [done] beside a tick. No name is
   * broken inside a word or cut short: with too little room for the texts to
   * stay readable, the title or the bars go, and then the last lists.
   */
  fun azkarWide(
    width: Int,
    height: Int,
    title: Line,
    detail: Line,
    names: List<Words>,
    counts: List<Line>,
    done: Line,
  ): AzkarWideFit {
    val room = widthOr(width, NARROWEST) - 32f
    val left = heightOr(height) - 27f
    val (sharedTitle, sharedDetail) = share(title, detail, room - 8f)
    val showsDetail = sharedTitle.size >= readable(title) && sharedDetail.size >= readable(detail)
    val head = if (showsDetail) sharedTitle else title.within(room)

    fun setting(tiles: Int, showsTitle: Boolean, bars: Boolean): AzkarWideFit {
      // The space between the tiles and inside each, and a little for a launcher that gives less than it says.
      val inside = (widthOr(width, NARROWEST) - 23f) / tiles - 5f - 16f - 2f
      val shown = names.take(tiles)
      val name = shown.maxBy { it.line.high }.line
      val count = alike(counts.take(tiles) + done.copy(wide = 0f)).within(inside)
      fun nameSize(scale: Float) = wrapped(name.atMost(scale).size, shown, inside)
      val space = 17f + if (bars) 9f else 0f
      val scale =
        largest { s ->
          val size = nameSize(s)
          val top = if (showsTitle) maxOf(head.atMost(s).height, if (showsDetail) sharedDetail.atMost(s).height else 0f) + 10f else 0f
          top + space + size * name.high * shown.maxOf { it.lines(size, inside) } + count.atMost(s).height <= left
        }
      val countSize = count.atMost(scale).size
      return AzkarWideFit(
        title = showsTitle,
        detail = showsTitle && showsDetail,
        bars = bars,
        tiles = tiles,
        doneWords = countSize * done.wide + 15f <= inside,
        titleSize = head.atMost(scale).size,
        detailSize = sharedDetail.atMost(scale).size,
        name = nameSize(scale),
        count = countSize,
      )
    }

    val settings =
      (names.size downTo 1).flatMap { tiles ->
        listOf(setting(tiles, true, true), setting(tiles, true, false), setting(tiles, false, true), setting(tiles, false, false))
      }
    val least = names.minOf { readable(it.line) }
    return settings.firstOrNull { it.name >= least && it.count >= readable(counts[0]) } ?: settings.maxBy { it.name }
  }

  /** The largest size up to [size] at which each of [texts] takes at most [MOST_LINES] in [room], no word broken. */
  private fun wrapped(size: Float, texts: List<Words>, room: Float): Float {
    var fits = minOf(size, room / texts.maxOf { text -> text.words.max() })
    while (fits > 1f && texts.any { it.lines(fits, room) > MOST_LINES }) fits *= 0.98f
    return fits
  }

  /** The smallest size [line] may be made before something else gives way: near its size at 100%, or well over half of what is asked. */
  private fun readable(line: Line): Float = maxOf(line.sp * 0.87f, line.size * 0.6f)

  /** A label and the countdown at the other end of its line, both made smaller to fit [room] together. */
  private fun share(label: Line, countdown: Line, room: Float): Pair<Line, Line> {
    val scale = largest { label.atMost(it).width + countdown.atMost(it).width <= room }
    return label.atMost(scale) to countdown.atMost(scale)
  }

  private fun widthOr(width: Int, narrowest: Float): Float = if (width > 0) width.toFloat() else narrowest

  /** With no height given, everything is shown. */
  private fun heightOr(height: Int): Float = if (height > 0) height.toFloat() else Float.MAX_VALUE

  private fun cellWidth(room: Float, cells: Int): Float = room / cells.coerceAtLeast(1) - 2f

  /** One line to stand for [lines], which share their size: as wide as the widest and as high as the highest. */
  private fun alike(lines: List<Line>): Line =
    lines.maxBy { it.wide }.copy(high = lines.maxOf { it.high })

  /** The largest text size that [fits]: no limit where the texts fit as they are. */
  private fun largest(fits: (Float) -> Boolean): Float {
    if (fits(Float.MAX_VALUE)) return Float.MAX_VALUE
    var scale = LARGEST_SCALE
    while (scale > LEAST_SCALE && !fits(scale)) scale -= STEP
    return scale
  }

  /** Android's text size goes up to 200%, and some makers' a little beyond. */
  private const val LARGEST_SCALE = 3f

  /** How many lines the layouts give a list's name, and the small widget's title. */
  private const val MOST_LINES = 3
}
