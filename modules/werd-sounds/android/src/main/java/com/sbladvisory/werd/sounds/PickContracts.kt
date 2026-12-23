package com.sbladvisory.werd.sounds

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import java.io.Serializable

/** What a picker came back with. Cancelled is not the same as picking silence. */
sealed interface Picked {
  data object Cancelled : Picked

  /** [uri] is null when the user picked "Silent" in the ringtone picker. */
  data class Sound(val uri: Uri?) : Picked
}

data class RingtoneRequest(val title: String, val current: String?) : Serializable

/** Android's own list of notification sounds. */
class RingtoneContract : AppContextActivityResultContract<RingtoneRequest, Picked> {
  override fun createIntent(context: Context, input: RingtoneRequest): Intent =
    Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
      .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_NOTIFICATION)
      .putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, input.title)
      .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
      .putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, DEFAULT_SOUND)
      .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, true)
      // Null marks "Silent" in the list.
      .putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, input.current?.let(Uri::parse))

  override fun parseResult(input: RingtoneRequest, resultCode: Int, intent: Intent?): Picked {
    if (resultCode != Activity.RESULT_OK || intent == null) return Picked.Cancelled
    val key = RingtoneManager.EXTRA_RINGTONE_PICKED_URI
    val uri =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        intent.getParcelableExtra(key, Uri::class.java)
      } else {
        @Suppress("DEPRECATION") intent.getParcelableExtra(key)
      }
    return Picked.Sound(uri)
  }
}

/** The system's file picker, for one audio file. */
class AudioFileContract : AppContextActivityResultContract<String, Picked> {
  override fun createIntent(context: Context, input: String): Intent =
    Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(input)

  override fun parseResult(input: String, resultCode: Int, intent: Intent?): Picked {
    val uri = intent?.data
    return if (resultCode != Activity.RESULT_OK || uri == null) Picked.Cancelled else Picked.Sound(uri)
  }
}
