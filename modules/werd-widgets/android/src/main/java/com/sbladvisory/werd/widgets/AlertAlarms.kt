package com.sbladvisory.werd.widgets

import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * The app's planned alerts, which expo-notifications keeps as alarms. Turning
 * exact alarms off deletes them all and stops the app, and nothing sets them
 * again until the app is opened. Allowing exact alarms leaves them inexact.
 */
internal object AlertAlarms {
  /**
   * expo-notifications sets every planned alert again when this receiver of
   * its own gets this action, as it does after a restart. By name, not by a
   * dependency between the two libraries: if either name ever changes, the
   * broadcast reaches nobody and the alerts wait for the app to be opened. A
   * Jest test holds both to the installed version. Of the actions it takes,
   * this is one an app may send: Android keeps BOOT_COMPLETED to itself.
   */
  const val RECEIVER = "expo.modules.notifications.service.NotificationsService"
  const val SETUP_ACTION = "android.intent.action.QUICKBOOT_POWERON"

  private const val EXACT_KEY = "exactAlarms"
  private const val TIMES_KEY = "alerts"

  /** When the planned alerts come, as the app last said. None while the user lets the app show no notifications. */
  fun planned(context: Context): List<Long> {
    val allowed = context.getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() ?: false
    if (!allowed) return emptyList()
    return read(prefs(context).getString(TIMES_KEY, null))
  }

  /** Keeps the times of the alerts the app has just planned. False when they are those kept already. */
  fun store(context: Context, times: List<Long>): Boolean {
    val text = times.joinToString(",")
    if (prefs(context).getString(TIMES_KEY, "") == text) return false
    prefs(context).edit().putString(TIMES_KEY, text).apply()
    return true
  }

  internal fun read(times: String?): List<Long> = times.orEmpty().split(",").mapNotNull { it.toLongOrNull() }

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** Sets the alerts again when exact alarms were allowed or turned off since the last look. */
  fun follow(context: Context, exact: Boolean) {
    val prefs = prefs(context)
    val changed = prefs.contains(EXACT_KEY) && prefs.getBoolean(EXACT_KEY, exact) != exact
    remember(context, exact)
    if (!changed || planned(context).isEmpty()) return
    try {
      context.sendBroadcast(Intent(SETUP_ACTION).setComponent(ComponentName(context.packageName, RECEIVER)))
    } catch (error: SecurityException) {
      // A phone that keeps this action to itself too: the alerts wait for the app.
      Log.w("WerdWidgets", "The alerts could not be set again", error)
    }
  }

  /** The alerts are planned with exact alarms allowed or not, as they are now. */
  fun remember(context: Context, exact: Boolean) {
    val prefs = prefs(context)
    if (prefs.contains(EXACT_KEY) && prefs.getBoolean(EXACT_KEY, exact) == exact) return
    prefs.edit().putBoolean(EXACT_KEY, exact).apply()
  }
}
