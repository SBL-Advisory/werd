package com.sbladvisory.werd.sounds

import android.app.AlarmManager
import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.ContextWrapper
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.net.Uri
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.service.notification.StatusBarNotification
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationContent
import expo.modules.notifications.notifications.model.NotificationRequest
import expo.modules.notifications.notifications.triggers.DateTrigger
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.ExpoSchedulingDelegate
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager

/** The phone's media, with a file at every address. */
class Sounds : ContentProvider() {
  override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor =
    ParcelFileDescriptor.open(File.createTempFile("sound", null), ParcelFileDescriptor.MODE_READ_ONLY)

  override fun onCreate() = true

  override fun getType(uri: Uri) = "audio/mpeg"

  override fun query(uri: Uri, columns: Array<String>?, where: String?, values: Array<String>?, order: String?) = null

  override fun insert(uri: Uri, values: ContentValues?) = null

  override fun update(uri: Uri, values: ContentValues?, where: String?, whereValues: Array<String>?) = 0

  val deleted = mutableListOf<Uri>()

  /** The number of the only file here, whose title is Azan. */
  var number = "26"

  /** As the phone's media does: a title is looked for under any number, and has no address if it is not there. */
  override fun uncanonicalize(uri: Uri): Uri? {
    if (uri.getQueryParameter("title") != "Azan") return null
    val folder = uri.path!!.substringBeforeLast('/')
    return uri.buildUpon().path("$folder/$number").clearQuery().build()
  }

  override fun delete(uri: Uri, where: String?, values: Array<String>?): Int {
    deleted += uri
    return 1
  }
}

/** Runs the installed expo-notifications and Werd's receiver on Android's own code. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [32])
class AlertServiceTest {
  private val app: Application = RuntimeEnvironment.getApplication()
  private val alarms = shadowOf(app.getSystemService(AlarmManager::class.java))
  private val shade = app.getSystemService(NotificationManager::class.java)
  private val library = NotificationsService::class.java.name
  private val ours = AlertService::class.java.name

  private val soon = System.currentTimeMillis() + 60 * 60_000
  /** There only once `Sounds` answers for it. */
  private val azan = Uri.parse("content://media/external_primary/audio/media/26?title=Azan&canonical=1")

  @Before
  fun channels() {
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    channel(DEFAULT_PRAYER_CHANNEL, DEFAULT_SOUND)
    channel("prayers-88dc6833", azan)
  }

  private fun channel(id: String, sound: Uri?) =
    shade.createNotificationChannel(
      NotificationChannel(id, id, NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(sound, AudioAttributes.Builder().build())
      },
    )

  private fun request(id: String, at: Long = soon, channel: String = "prayers-88dc6833") =
    NotificationRequest(id, NotificationContent.Builder().setTitle(id).build(), DateTrigger(channel, at, true))

  /** With the receiver off, everything is as in the versions of Werd before it. */
  private fun receiver(enabled: Boolean) {
    val state =
      if (enabled) PackageManager.COMPONENT_ENABLED_STATE_DEFAULT else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
    app.packageManager.setComponentEnabledSetting(ComponentName(app, AlertService::class.java), state, 0)
  }

  private fun scheduledInTheVersionBefore(vararg ids: String, at: Long = soon) {
    receiver(false)
    ids.forEach { NotificationsService.schedule(app, request(it, at)) }
    eventually(ids.map { Triple(it, library, at) }) { pending() }
    receiver(true)
  }

  /** The library works on threads of its own, which take their time on a busy computer. */
  private fun <T> eventually(expected: T, actual: () -> T) {
    repeat(30) { if (actual() != expected) settle() }
    // Nothing may come after it either.
    settle()
    assertEquals(expected, actual())
  }

  /** Lets the broadcasts within the app arrive, and the threads they start finish. */
  private fun settle() =
    repeat(30) {
      shadowOf(Looper.getMainLooper()).idle()
      Thread.sleep(10)
    }

  @Suppress("DEPRECATION")
  private fun pending() =
    alarms.scheduledAlarms.map {
      val intent = shadowOf(it.operation).savedIntent
      Triple(intent.getStringExtra("identifier")!!, intent.component!!.className, it.triggerAtMs)
    }.sortedBy { it.first }

  /** The time of an alarm comes. Returns how often its alert was handed on to be shown. */
  @Suppress("DEPRECATION")
  private fun ring(due: ShadowAlarmManager.ScheduledAlarm): Int {
    shadowOf(app).clearBroadcastIntents()
    due.operation!!.send()
    val handedOn = { shadowOf(app).broadcastIntents.count { it.getStringExtra("type") == "present" } }
    repeat(10) { if (handedOn() == 0) settle() }
    // A second time would come right after.
    settle()
    return handedOn()
  }

  /** The one alert in the shade, which the library puts there in its own time. */
  private fun shown(): StatusBarNotification {
    repeat(200) { if (shade.activeNotifications.isEmpty()) settle() }
    return shade.activeNotifications.single()
  }

  /** The library compares with the real clock. */
  private fun waitFor(time: Long) = Thread.sleep(maxOf(0, time - System.currentTimeMillis()) + 10)

  private fun updated() {
    app.sendBroadcast(Intent(Intent.ACTION_MY_PACKAGE_REPLACED).setPackage(app.packageName))
    settle()
  }

  @Test
  fun takesTheWorkOfTheLibrary() {
    NotificationsService.schedule(app, request("a"))
    settle()
    eventually(listOf(Triple("a", ours, soon))) { pending() }
  }

  @Test
  fun findsTheAlarmsTheLibrarySets() {
    assertNull(oldAlarm(app, "prayer:fajr:2026-03-08"))
    scheduledInTheVersionBefore("prayer:fajr:2026-03-08")
    assertNotNull(oldAlarm(app, "prayer:fajr:2026-03-08"))
  }

  @Test
  fun anUpdateLeavesOneAlarmForEachAlert() {
    scheduledInTheVersionBefore("a", "b", "c")
    updated()
    eventually(listOf("a", "b", "c").map { Triple(it, ours, soon) }) { pending() }
  }

  @Test
  fun aSyncLeavesOneAlarmWhereThePhoneDoesNotTellOfTheUpdate() {
    scheduledInTheVersionBefore("a", "b", "c")
    NotificationsService.schedule(app, request("a"))
    NotificationsService.schedule(app, request("b", soon + 5 * 60_000))
    NotificationsService.removeScheduledNotification(app, "c")
    settle()
    eventually(listOf(Triple("a", ours, soon), Triple("b", ours, soon + 5 * 60_000))) { pending() }
    NotificationsService.removeAllScheduledNotifications(app)
    settle()
    eventually(emptyList()) { pending() }
  }

  @Test
  fun removingAllAlsoRemovesTheOldAlarms() {
    scheduledInTheVersionBefore("a")
    NotificationsService.removeAllScheduledNotifications(app)
    settle()
    eventually(emptyList()) { pending() }
  }

  @Test
  fun anOldAlarmThatRingsBeforeAnythingReplacedItShowsItsAlertOnce() {
    val at = System.currentTimeMillis() + 10_000
    scheduledInTheVersionBefore("a", at = at)
    val alarm = alarms.scheduledAlarms.single()
    waitFor(at)
    assertEquals(1, ring(alarm))
    assertEquals("a", shown().tag)
    // Off the list, so an update that comes after it does not bring it again.
    updated()
    eventually(emptyList()) { pending() }
  }

  @Test
  fun anAlertWhoseSoundIsGoneIsShownWithTheDefaultSound() {
    val at = System.currentTimeMillis() + 10_000
    NotificationsService.schedule(app, request("a", at))
    eventually(listOf(Triple("a", ours, at))) { pending() }
    val alarm = alarms.scheduledAlarms.single()
    waitFor(at)
    assertEquals(1, ring(alarm))
    val shown = shown()
    assertEquals("a", shown.tag)
    assertEquals(DEFAULT_PRAYER_CHANNEL, shown.notification.channelId)
  }

  @Test
  fun anAlertWhoseSoundIsThereKeepsItsChannel() {
    val presentation = SoundCheckingPresentation(app)
    val alert = Notification(request("a"))
    assertEquals(DEFAULT_PRAYER_CHANNEL, channelOf(presentation.withSoundThatPlays(alert)))
    Robolectric.setupContentProvider(Sounds::class.java, "media")
    assertSame(alert, presentation.withSoundThatPlays(alert))
  }

  @Test
  fun onlyAChosenSoundIsChecked() {
    val presentation = SoundCheckingPresentation(app)
    channel("prayers-silent", null)
    channel("reminders", azan)
    for (id in listOf(DEFAULT_PRAYER_CHANNEL, "prayers-silent", "reminders", "prayers-unknown")) {
      val alert = Notification(request("a", channel = id))
      assertSame(alert, presentation.withSoundThatPlays(alert))
    }
  }

  /** With a sound the user set in the system's settings, Android 12 shows the alert even if it is gone. */
  @Test
  fun aSoundTheUserSetIsLeftToAndroid() {
    val channel = shade.getNotificationChannel("prayers-88dc6833")
    val lock = NotificationChannel::class.java.getField("USER_LOCKED_SOUND").getInt(null)
    NotificationChannel::class.java.getMethod("lockFields", Int::class.javaPrimitiveType).invoke(channel, lock)
    shade.createNotificationChannel(channel)
    val alert = Notification(request("a"))
    assertSame(alert, SoundCheckingPresentation(app).withSoundThatPlays(alert))
  }

  /** The replacement is set by then, so the alert must come once all the same, and those after it be set. */
  @Test
  fun anOldAlarmThatCannotBeCancelledDoublesNothing() {
    val at = System.currentTimeMillis() + 10_000
    scheduledInTheVersionBefore("a", "b", at = at)
    val old = alarms.scheduledAlarms.toList()
    val broken =
      object : ContextWrapper(app) {
        override fun getSystemService(name: String): Any? =
          if (name == Context.ALARM_SERVICE) throw SecurityException("no") else super.getSystemService(name)
      }
    val scheduling = OneAlarmEach(broken, ExpoSchedulingDelegate(app))
    listOf("a", "b").forEach { scheduling.scheduleNotification(request(it, at)) }
    val all = alarms.scheduledAlarms.toList()
    assertEquals(listOf("a", "b"), pending().filter { it.second == ours }.map { it.first })
    waitFor(at)
    var shown = 0
    for (alarm in old + (all - old.toSet())) {
      try {
        shown += ring(alarm)
      } catch (error: PendingIntent.CanceledException) {
        // Android drops such an alarm.
      }
    }
    assertEquals(2, shown)
  }

  /** The number of a deleted file can belong to another one by now. */
  @Test
  fun onlyTheVeryCopyIsDeleted() {
    val sounds = Robolectric.setupContentProvider(Sounds::class.java, "media")
    SoundFiles.delete(app, azan.buildUpon().clearQuery().appendQueryParameter("title", "Other").build())
    assertEquals(emptyList<Uri>(), sounds.deleted)
    // The copy was deleted outside Werd, and the same file chosen again.
    sounds.number = "27"
    SoundFiles.delete(app, azan)
    assertEquals(emptyList<Uri>(), sounds.deleted)
    sounds.number = "26"
    SoundFiles.delete(app, azan)
    assertEquals(1, sounds.deleted.size)
  }

  private fun channelOf(notification: Notification) = notification.notificationRequest.trigger.getNotificationChannel()
}
