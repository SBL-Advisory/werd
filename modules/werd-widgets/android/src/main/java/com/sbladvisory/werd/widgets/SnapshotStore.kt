package com.sbladvisory.werd.widgets

import android.content.Context
import android.util.Log
import org.json.JSONObject

private const val PREFS = "werd_widgets"
private const val KEY = "snapshot"
private const val VERSION = 1

/** The snapshot the app last wrote, kept in the app's private preferences. */
object SnapshotStore {
  fun write(context: Context, json: String?) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().apply {
      if (json == null) remove(KEY) else putString(KEY, json)
    }.apply()
  }

  fun read(context: Context): Snapshot? {
    val json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return null
    return try {
      parse(JSONObject(json))
    } catch (error: Exception) {
      Log.w("WerdWidgets", "Unreadable widget snapshot", error)
      null
    }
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
      labels = labels,
      days =
        (0 until days.length()).map { i ->
          val d = days.getJSONObject(i)
          val times = d.getJSONArray("times")
          Day(
            startsAt = d.getLong("startsAt"),
            gregorian = d.getString("gregorian"),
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
