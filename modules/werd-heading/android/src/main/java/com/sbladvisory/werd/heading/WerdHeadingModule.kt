package com.sbladvisory.werd.heading

import android.content.Context
import android.hardware.SensorManager
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val HEADING_EVENT = "onHeading"

/**
 * Where the top of the screen points. expo-location's compass on Android gives
 * the direction of the device's natural top, which is another side on a turned
 * tablet, and mixes the accelerometer's status into the compass's accuracy.
 * The reading matches HeadingReading in index.ts.
 */
class WerdHeadingModule : Module() {
  private val sensors: SensorManager?
    get() = appContext.reactContext?.getSystemService(Context.SENSOR_SERVICE) as? SensorManager

  private var observed = false
  private var compass: Compass? = null

  override fun definition() = ModuleDefinition {
    Name("WerdHeading")

    Events(HEADING_EVENT)

    OnStartObserving(HEADING_EVENT) { observe(true) }
    OnStopObserving(HEADING_EVENT) { observe(false) }
    OnActivityEntersForeground { setRunning(observed) }
    OnActivityEntersBackground { setRunning(false) }
    OnDestroy { observe(false) }
  }

  @Synchronized
  private fun observe(on: Boolean) {
    observed = on
    setRunning(on)
  }

  /** The sensors run only while the app listens and is in front. */
  @Synchronized
  private fun setRunning(on: Boolean) {
    compass?.stop()
    compass = null
    val manager = if (on) sensors else null
    if (manager == null) return
    compass =
      Compass(manager, ::displayRotation) { heading, accuracy ->
        sendEvent(HEADING_EVENT, mapOf("heading" to heading, "accuracy" to accuracy))
      }.also(Compass::start)
  }

  /** How far the display the app is on is turned from the device's natural position. */
  private fun displayRotation(): Int? {
    val activity = appContext.currentActivity ?: return null
    val display =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        activity.display
      } else {
        @Suppress("DEPRECATION") activity.windowManager.defaultDisplay
      }
    return display?.rotation
  }
}
