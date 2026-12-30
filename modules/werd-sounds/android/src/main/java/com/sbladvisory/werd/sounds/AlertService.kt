package com.sbladvisory.werd.sounds

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.annotation.RequiresApi
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.notifications.model.NotificationRequest
import expo.modules.notifications.notifications.triggers.ChannelAwareTrigger
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate
import expo.modules.notifications.service.delegates.ExpoSchedulingDelegate
import expo.modules.notifications.service.interfaces.SchedulingDelegate

/** The channels of prayer alerts, as named in domain/sounds.ts: the phone's default sound, and one for each chosen sound. */
internal const val DEFAULT_PRAYER_CHANNEL = "prayers"
internal const val CHOSEN_SOUND_PREFIX = "prayers-"

/**
 * expo-notifications' own receiver, with one check more, on Android 12 and 12L
 * alone (res/values-v31). There the system refuses an alert whose channel
 * plays a sound that is gone, and the library lets that end the app. Android
 * 13 and later play the phone's default sound instead, as this does.
 *
 * The library sends its work, and points its alarms, to the receiver with the
 * highest priority: this one, where it is enabled.
 */
@RequiresApi(Build.VERSION_CODES.S)
class AlertService : NotificationsService() {
  override fun getPresentationDelegate(context: Context) = SoundCheckingPresentation(context)

  override fun getSchedulingDelegate(context: Context): SchedulingDelegate = OneAlarmEach(context)
}

/**
 * Shows an alert whose sound is gone in the channel of the phone's default
 * sound. Only a sound that Werd gave the channel: with one that the user set
 * in the system's settings, Android shows the alert whether it is there or not.
 */
@RequiresApi(Build.VERSION_CODES.S)
class SoundCheckingPresentation(context: Context) : ExpoPresentationDelegate(context) {
  override fun presentNotification(notification: Notification, behavior: NotificationBehaviorRecord?) =
    super.presentNotification(withSoundThatPlays(notification), behavior)

  internal fun withSoundThatPlays(notification: Notification): Notification {
    val request = notification.notificationRequest
    val id = request.trigger?.getNotificationChannel()
    if (id == null || !id.startsWith(CHOSEN_SOUND_PREFIX)) return notification
    val channel = context.getSystemService(NotificationManager::class.java).getNotificationChannel(id)
    val sound = channel?.sound
    if (sound == null || channel.hasUserSetSound() || canOpen(context, sound)) return notification
    Log.w(TAG, "The sound of an alert is gone, so it plays the phone's default")
    val moved = NotificationRequest(request.identifier, request.content, ChannelAwareTrigger(DEFAULT_PRAYER_CHANNEL))
    return Notification(moved, notification.originDate)
  }
}

/**
 * Sets and cancels alarms as the library does, and each time cancels the alarm
 * of the same alert that names the library's own receiver. Those were set
 * before Werd had this one. Left beside the new alarm, an alert would come
 * twice, or once more at a time it no longer has.
 *
 * An old alarm that nothing has replaced yet still works: the library's
 * receiver takes it, and hands the alert on to this one.
 */
class OneAlarmEach(
  private val context: Context,
  private val library: SchedulingDelegate = ExpoSchedulingDelegate(context),
) : SchedulingDelegate by library {
  override fun scheduleNotification(request: NotificationRequest) {
    // In this order the alert always has an alarm, even if the app ends in between.
    library.scheduleNotification(request)
    cancelOldAlarm(request.identifier)
  }

  /** After an update of the app. One by one, so that no alert has two alarms for longer than a moment. */
  override fun setupScheduledNotifications() {
    for (request in library.getAllScheduledNotifications()) {
      try {
        scheduleNotification(request)
      } catch (error: Exception) {
        Log.w(TAG, "An alert could not be set again", error)
      }
    }
  }

  override fun removeScheduledNotifications(identifiers: Collection<String>) {
    library.removeScheduledNotifications(identifiers)
    identifiers.forEach(::cancelOldAlarm)
  }

  override fun removeAllScheduledNotifications() {
    val identifiers = library.getAllScheduledNotifications().map { it.identifier }
    library.removeAllScheduledNotifications()
    identifiers.forEach(::cancelOldAlarm)
  }

  /**
   * Never fails, as the new alarm is set by then and the alerts after it wait.
   * Either of the two steps is enough: an alarm whose intent is cancelled
   * reaches nobody.
   */
  private fun cancelOldAlarm(identifier: String) {
    val alarm = oldAlarm(context, identifier) ?: return
    try {
      context.getSystemService(AlarmManager::class.java).cancel(alarm)
    } catch (error: Exception) {
      Log.w(TAG, "An old alarm could not be cancelled", error)
    }
    alarm.cancel()
  }
}

/**
 * The alarm the library sets for an alert when it is the only receiver; null
 * when there is none. Android finds it only by the same receiver, address,
 * code and flags, so these are those of `createNotificationTrigger` in the
 * library. AlertServiceTest holds them to the installed version.
 */
internal fun oldAlarm(context: Context, identifier: String): PendingIntent? {
  val receiver = NotificationsService::class.java.name
  val address =
    Uri.parse("expo-notifications://notifications/")
      .buildUpon()
      .appendPath("scheduled")
      .appendPath(identifier)
      .appendPath("trigger")
      .build()
  val intent =
    Intent(NotificationsService.NOTIFICATION_EVENT_ACTION, address)
      .setComponent(ComponentName(context.packageName, receiver))
  val mutable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
  return PendingIntent.getBroadcast(context, receiver.hashCode(), intent, PendingIntent.FLAG_NO_CREATE or mutable)
}
