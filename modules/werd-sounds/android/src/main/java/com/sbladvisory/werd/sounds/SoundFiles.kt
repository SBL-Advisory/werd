package com.sbladvisory.werd.sounds

import android.content.ContentValues
import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import androidx.annotation.RequiresApi
import java.io.IOException

/** The largest file taken: a long azan in good quality is well below it. */
const val MAX_SOUND_BYTES = 20L * 1024 * 1024

class NotAudio : Exception()

class TooLarge : Exception()

/**
 * The user's own sounds. The file is copied into the phone's shared
 * Notifications folder: the system plays a notification's sound itself, so it
 * must be able to read the file, and the copy stays when the original is moved
 * or deleted. An app needs no permission for media it adds, from Android 10.
 */
@RequiresApi(Build.VERSION_CODES.Q)
object SoundFiles {
  private val FOLDER = "${Environment.DIRECTORY_NOTIFICATIONS}/Werd"

  fun copy(context: Context, source: Uri): Pair<Uri, String> {
    val type = audioType(context, source) ?: throw NotAudio()
    val name = displayName(context, source)
    val resolver = context.contentResolver
    val values =
      ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, name)
        put(MediaStore.MediaColumns.MIME_TYPE, type)
        put(MediaStore.MediaColumns.RELATIVE_PATH, FOLDER)
        put(MediaStore.Audio.AudioColumns.IS_NOTIFICATION, 1)
        // Hidden from other apps until it is whole.
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }
    val collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    val copy = resolver.insert(collection, values) ?: throw IOException("The media store took no file")
    return try {
      val input = resolver.openInputStream(source) ?: throw IOException("The chosen file cannot be read")
      input.use { from ->
        val output = resolver.openOutputStream(copy) ?: throw IOException("The copy cannot be written")
        output.use { to ->
          val buffer = ByteArray(64 * 1024)
          var total = 0L
          while (true) {
            val read = from.read(buffer)
            if (read < 0) break
            total += read
            if (total > MAX_SOUND_BYTES) throw TooLarge()
            to.write(buffer, 0, read)
          }
        }
      }
      resolver.update(copy, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
      // With the title in it, the address still finds this file, and no other, if
      // the phone numbers its media again.
      (resolver.canonicalize(copy) ?: copy) to name.substringBeforeLast('.')
    } catch (error: Exception) {
      resolver.delete(copy, null, null)
      throw error
    }
  }

  /**
   * Deletes a copy, if its number still belongs to its title. When the copy is
   * gone, the phone looks for its title alone, and would find the same sound
   * chosen again, which is in use. A copy the phone has renumbered stays.
   */
  fun delete(context: Context, copy: Uri) {
    val resolver = context.contentResolver
    val now = resolver.uncanonicalize(copy) ?: return
    if (now.lastPathSegment != copy.lastPathSegment) return
    resolver.delete(now, null, null)
  }

  /** The file's audio type, or null when it holds no sound the phone can read. */
  private fun audioType(context: Context, source: Uri): String? {
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(context, source)
      if (retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) != "yes") return null
      if (retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO) == "yes") return null
      val type = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_MIMETYPE)
      // The media store takes only audio types in its audio folders; Ogg is often reported without one.
      when {
        type == null -> context.contentResolver.getType(source)?.takeIf { it.startsWith("audio/") }
        type.startsWith("audio/") -> type
        type == "application/ogg" -> "audio/ogg"
        else -> null
      }
    } catch (error: RuntimeException) {
      // How the retriever says that it cannot read a file.
      null
    } finally {
      retriever.release()
    }
  }

  private fun displayName(context: Context, source: Uri): String {
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME)
    val name =
      context.contentResolver.query(source, columns, null, null, null)?.use { cursor ->
        if (cursor.moveToFirst() && !cursor.isNull(0)) cursor.getString(0) else null
      }
    return name?.takeIf { it.isNotBlank() } ?: "Azan"
  }
}
