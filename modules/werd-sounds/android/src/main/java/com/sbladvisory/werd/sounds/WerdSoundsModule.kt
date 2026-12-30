package com.sbladvisory.werd.sounds

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

val DEFAULT_SOUND: Uri = Settings.System.DEFAULT_NOTIFICATION_URI

internal const val TAG = "WerdSounds"

/** Whether a sound is there and may be read. */
internal fun canOpen(context: Context, uri: Uri): Boolean =
  try {
    context.contentResolver.openAssetFileDescriptor(uri, "r")?.use { true } ?: false
  } catch (error: Exception) {
    false
  }

/**
 * The sounds a prayer alert can play besides the phone's default. A channel
 * made by expo-notifications plays only sounds built into the app, so Werd
 * makes the channels of chosen sounds here. The results match PickResult in
 * index.ts.
 */
class WerdSoundsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private lateinit var ringtonePicker: AppContextActivityResultLauncher<RingtoneRequest, Picked>
  private lateinit var filePicker: AppContextActivityResultLauncher<String, Picked>

  override fun definition() = ModuleDefinition {
    Name("WerdSounds")

    /** Channels carry the sound, from Android 8. */
    Constant("canChoose") { Build.VERSION.SDK_INT >= Build.VERSION_CODES.O }

    /** Adding a file to the shared folders takes no permission from Android 10. */
    Constant("canUseFiles") { Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q }

    RegisterActivityContracts {
      ringtonePicker = registerForActivityResult(RingtoneContract())
      filePicker = registerForActivityResult(AudioFileContract())
    }

    /** Android's list of notification sounds, with [current] marked: a URI, "default", or null for none. */
    AsyncFunction("pickPhoneSound") Coroutine { title: String, current: String? ->
      val existing = if (current == "default") DEFAULT_SOUND.toString() else current
      when (val picked = ringtonePicker.launch(RingtoneRequest(title, existing))) {
        Picked.Cancelled -> result("cancelled")
        is Picked.Sound ->
          when {
            picked.uri == DEFAULT_SOUND || RingtoneManager.isDefault(picked.uri) -> result("default")
            else -> result("phone", picked.uri, titleOf(picked.uri))
          }
      }
    }

    /** Asks for an audio file. Null when none was picked. */
    AsyncFunction("pickSoundFile") Coroutine { ->
      (filePicker.launch("audio/*") as? Picked.Sound)?.uri?.toString()
    }

    /** Copies a file picked with pickSoundFile to where the system can play it. */
    AsyncFunction("copySoundFile") Coroutine { source: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return@Coroutine result("cancelled")
      withContext(Dispatchers.IO) {
        try {
          val (uri, name) = SoundFiles.copy(context, Uri.parse(source))
          result("file", uri, name)
        } catch (error: NotAudio) {
          result("notAudio")
        } catch (error: TooLarge) {
          result("tooLarge")
        }
      }
    }

    /**
     * Creates or renames the channel [id] for prayer alerts with [sound], null
     * for none. Android keeps the sound a channel was made with, so each sound
     * needs its own ID. False when the phone does not let Werd use the sound.
     */
    AsyncFunction("setChannel") { id: String, name: String, sound: String? ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@AsyncFunction false
      val uri = sound?.let(Uri::parse)
      if (uri != null && !canOpen(context, uri)) return@AsyncFunction false
      val channel =
        NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH).apply {
          lockscreenVisibility = Notification.VISIBILITY_PUBLIC
          setSound(
            uri,
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_NOTIFICATION)
              .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
              .build(),
          )
        }
      try {
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        true
      } catch (error: SecurityException) {
        Log.w(TAG, "The phone does not allow this sound", error)
        false
      }
    }

    /** Whether a chosen sound can still be read. */
    AsyncFunction("soundExists") { sound: String -> canOpen(context, Uri.parse(sound)) }

    /** Deletes a copy made by copySoundFile. Never fails: at worst a file stays behind. */
    AsyncFunction("deleteSoundFile") { sound: String ->
      try {
        SoundFiles.delete(context, Uri.parse(sound))
      } catch (error: Exception) {
        Log.w(TAG, "A sound file could not be deleted", error)
      }
      Unit
    }
  }

  private fun result(kind: String, uri: Uri? = null, name: String? = null): Map<String, String?> =
    mapOf("kind" to kind, "uri" to uri?.toString(), "name" to name)

  private fun titleOf(uri: Uri): String? =
    try {
      RingtoneManager.getRingtone(context, uri)?.getTitle(context)
    } catch (error: RuntimeException) {
      null
    }
}
