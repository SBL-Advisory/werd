package com.sbladvisory.werd.heading

import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock

/**
 * One run of the compass, from [start] to [stop]. Readings arrive on the main
 * thread. [rotation] is the display's, or null when there is no display.
 */
class Compass(
  private val sensors: SensorManager,
  private val rotation: () -> Int?,
  private val onReading: (heading: Double, accuracy: Int) -> Unit,
) : SensorEventListener {
  private val gate = HeadingGate()
  private var gravity: FloatArray? = null

  /** A phone without one of the two sensors sends no reading. */
  fun start() {
    val accelerometer = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) ?: return
    val magnetometer = sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD) ?: return
    sensors.registerListener(this, accelerometer, SensorManager.SENSOR_DELAY_UI)
    sensors.registerListener(this, magnetometer, SensorManager.SENSOR_DELAY_UI)
  }

  fun stop() = sensors.unregisterListener(this)

  override fun onSensorChanged(event: SensorEvent) {
    if (event.sensor.type == Sensor.TYPE_ACCELEROMETER) {
      // Android uses the event's array again for later events.
      gravity = event.values.copyOf(3)
      return
    }
    val heading = screenHeading(gravity ?: return, event.values.copyOf(3), rotation() ?: return) ?: return
    // The status comes with every magnetometer event. onAccuracyChanged is not
    // called for one that is unreliable from the start.
    if (gate.passes(heading, event.accuracy, SystemClock.elapsedRealtime())) {
      onReading(heading, event.accuracy)
    }
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
