package com.sbladvisory.werd.widgets

import android.content.Context
import android.util.Log
import org.json.JSONObject

internal const val PREFS = "werd_widgets"
private const val KEY = "snapshot"
private const val AZKAR_KEY = "azkar"
private const val VERSION = 1
private const val AZKAR_VERSION = 1

/** The snapshots the app last wrote, kept in the app's private preferences. */
object SnapshotStore {
  /**
   * Stores the prayer widgets' snapshot, and gives its look to the azkar
   * widgets' one. The daily background task writes only this snapshot, and a
   * new look (a new default colour after an update, say) must not reach one
   * kind of widget days before the other.
   */
  fun write(context: Context, json: String?) {
    put(context, KEY, json)
    if (json == null) return
    val azkar = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(AZKAR_KEY, null) ?: return
    withAppearanceOf(azkar, json)?.let { put(context, AZKAR_KEY, it) }
  }

  fun writeAzkar(context: Context, json: String?) = put(context, AZKAR_KEY, json)

  /** [azkar] with the appearance of [prayer]. Null when that changes nothing, or either cannot be read. */
  internal fun withAppearanceOf(azkar: String, prayer: String): String? =
    try {
      val look = JSONObject(prayer).optJSONObject("appearance")
      val root = JSONObject(azkar)
      if (look == null || look.toString() == root.optJSONObject("appearance")?.toString()) {
        null
      } else {
        root.put("appearance", look).toString()
      }
    } catch (error: Exception) {
      null
    }

  fun read(context: Context): Snapshot? = get(context, KEY, ::parse)

  fun readAzkar(context: Context): AzkarSnapshot? = get(context, AZKAR_KEY, ::parseAzkar)

  private fun put(context: Context, key: String, json: String?) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().apply {
      if (json == null) remove(key) else putString(key, json)
    }.apply()
  }

  private fun <T> get(context: Context, key: String, parse: (JSONObject) -> T?): T? {
    val json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(key, null) ?: return null
    return try {
      parse(JSONObject(json))
    } catch (error: Exception) {
      Log.w("WerdWidgets", "Unreadable widget snapshot: $key", error)
      null
    }
  }

  internal fun parseAzkar(root: JSONObject): AzkarSnapshot? {
    if (root.optInt("version") != AZKAR_VERSION) return null
    val l = root.getJSONObject("labels")
    val lists = root.getJSONArray("lists")
    val segments = root.getJSONArray("segments")
    return AzkarSnapshot(
      rtl = root.getBoolean("rtl"),
      theme = root.getString("theme"),
      labels =
        AzkarLabels(
          choose = l.getString("choose"),
          allDone = l.getString("allDone"),
          progress = l.getString("progress"),
          listsDone = l.getString("listsDone"),
        ),
      lists =
        (0 until lists.length()).map { i ->
          val list = lists.getJSONObject(i)
          AzkarList(list.getString("id"), list.getString("name"), list.getInt("total"), parseRounds(list, root))
        },
      segments =
        (0 until segments.length()).map { i ->
          val s = segments.getJSONObject(i)
          Segment(
            from = s.getLong("from"),
            list = if (s.isNull("list")) null else s.getString("list"),
            title = if (s.isNull("title")) null else s.getString("title"),
          )
        },
      segmentsUntil = root.getLong("segmentsUntil"),
      appearance = parseAppearance(root),
    )
  }

  private fun parseRounds(list: JSONObject, root: JSONObject): List<AzkarRound> {
    // Added later: in an older app's snapshot a list has one count, for the whole day.
    val rounds =
      list.optJSONArray("rounds")
        ?: return listOf(AzkarRound(root.getLong("dayStart"), root.getLong("dayEnd"), list.getInt("done")))
    return (0 until rounds.length()).map { i ->
      val round = rounds.getJSONObject(i)
      AzkarRound(round.getLong("from"), round.getLong("until"), round.getInt("done"))
    }
  }

  /**
   * The chosen colour and transparency. Added later: an older app's snapshot
   * has none and is drawn in the default colour, solid. A colour that cannot
   * be read falls back to the default's, one by one; the two progress colours
   * fall back to the snapshot's own accent and the colour on it.
   */
  internal fun parseAppearance(root: JSONObject): Appearance {
    val look = root.optJSONObject("appearance") ?: return DEFAULT_APPEARANCE
    return Appearance(
      light = parseTones(look.optJSONObject("light"), DEFAULT_APPEARANCE.light),
      dark = parseTones(look.optJSONObject("dark"), DEFAULT_APPEARANCE.dark),
      transparency = look.optInt("transparency", 0).coerceIn(0, 100),
    )
  }

  private fun parseTones(json: JSONObject?, fallback: Tones): Tones {
    if (json == null) return fallback
    fun color(name: String, otherwise: Int) = parseHexColor(json.optString(name)) ?: otherwise
    val accent = color("accent", fallback.accent)
    val onAccent = color("onAccent", fallback.onAccent)
    return Tones(
      card = color("card", fallback.card),
      border = color("border", fallback.border),
      ink = color("ink", fallback.ink),
      muted = color("muted", fallback.muted),
      accent = accent,
      onAccent = onAccent,
      onAccentMuted = color("onAccentMuted", fallback.onAccentMuted),
      soft = color("soft", fallback.soft),
      tile = color("tile", fallback.tile),
      // Added later still: an older app's snapshot drew its progress in its
      // accent, and keeps doing so until the app writes a new one.
      progress = color("progress", accent),
      onAccentProgress = color("onAccentProgress", onAccent),
    )
  }

  internal fun parse(root: JSONObject): Snapshot? {
    if (root.optInt("version") != VERSION) return null
    val l = root.getJSONObject("labels")
    val labels =
      Labels(
        next = l.getString("next"),
        until = l.getString("until"),
        since = l.getString("since"),
        lessThanMinute = l.getString("lessThanMinute"),
        hourUnit = l.getString("hourUnit"),
        minuteUnit = l.getString("minuteUnit"),
        passed = l.getString("passed"),
        now = l.getString("now"),
        stale = l.getString("stale"),
      )
    val days = root.getJSONArray("days")
    return Snapshot(
      rtl = root.getBoolean("rtl"),
      theme = root.getString("theme"),
      place = root.getString("place"),
      // Added later: an older app's snapshot has no such field.
      dateDisplay = root.optString("dateDisplay", DATE_BOTH),
      appearance = parseAppearance(root),
      // Added later too: an older app's widgets always showed sunrise.
      showSunrise = root.optBoolean("showSunrise", true),
      labels = labels,
      days =
        (0 until days.length()).map { i ->
          val d = days.getJSONObject(i)
          val times = d.getJSONArray("times")
          val gregorian = d.getString("gregorian")
          Day(
            startsAt = d.getLong("startsAt"),
            gregorian = gregorian,
            gregorianShort = d.optString("gregorianShort", gregorian),
            hijri = if (d.isNull("hijri")) null else d.getString("hijri"),
            times =
              (0 until times.length()).map { j ->
                val t = times.getJSONObject(j)
                Time(t.getString("prayer"), t.getString("name"), t.getLong("at"), t.getString("time"))
              },
          )
        },
    )
  }
}
