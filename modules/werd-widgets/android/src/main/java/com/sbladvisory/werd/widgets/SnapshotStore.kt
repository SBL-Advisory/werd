package com.sbladvisory.werd.widgets

import android.content.Context
import android.util.Log
import org.json.JSONObject

private const val PREFS = "werd_widgets"
private const val KEY = "snapshot"
private const val AZKAR_KEY = "azkar"
private const val VERSION = 1
private const val AZKAR_VERSION = 1

/** The snapshots the app last wrote, kept in the app's private preferences. */
object SnapshotStore {
  fun write(context: Context, json: String?) = put(context, KEY, json)

  fun writeAzkar(context: Context, json: String?) = put(context, AZKAR_KEY, json)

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

  private fun parseAzkar(root: JSONObject): AzkarSnapshot? {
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
          AzkarList(list.getString("id"), list.getString("name"), list.getInt("done"), list.getInt("total"))
        },
      dayStart = root.getLong("dayStart"),
      dayEnd = root.getLong("dayEnd"),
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

  /**
   * The chosen colour and transparency. Added later: an older app's snapshot
   * has none and is drawn in green, solid. A colour that cannot be read falls
   * back to green's, one by one.
   */
  internal fun parseAppearance(root: JSONObject): Appearance {
    val look = root.optJSONObject("appearance") ?: return GREEN
    return Appearance(
      light = parseTones(look.optJSONObject("light"), GREEN.light),
      dark = parseTones(look.optJSONObject("dark"), GREEN.dark),
      transparency = look.optInt("transparency", 0).coerceIn(0, 100),
    )
  }

  private fun parseTones(json: JSONObject?, fallback: Tones): Tones {
    if (json == null) return fallback
    fun color(name: String, otherwise: Int) = parseHexColor(json.optString(name)) ?: otherwise
    return Tones(
      card = color("card", fallback.card),
      border = color("border", fallback.border),
      ink = color("ink", fallback.ink),
      muted = color("muted", fallback.muted),
      accent = color("accent", fallback.accent),
      onAccent = color("onAccent", fallback.onAccent),
      onAccentMuted = color("onAccentMuted", fallback.onAccentMuted),
      soft = color("soft", fallback.soft),
      tile = color("tile", fallback.tile),
    )
  }

  private fun parse(root: JSONObject): Snapshot? {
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
