package android.app

/**
 * Notes which of Android's calls an alarm is set with. In Android's own
 * package, where alone an AlarmManager can be made.
 */
class RecordingAlarmManager : AlarmManager() {
  val calls = mutableListOf<String>()

  override fun setExactAndAllowWhileIdle(type: Int, at: Long, operation: PendingIntent) {
    calls += "setExactAndAllowWhileIdle ${name(type)} $at"
  }

  override fun setExact(type: Int, at: Long, operation: PendingIntent) {
    calls += "setExact ${name(type)} $at"
  }

  override fun setAndAllowWhileIdle(type: Int, at: Long, operation: PendingIntent) {
    calls += "setAndAllowWhileIdle ${name(type)} $at"
  }

  override fun setWindow(type: Int, at: Long, window: Long, operation: PendingIntent) {
    calls += "setWindow ${name(type)} $at + $window"
  }

  override fun set(type: Int, at: Long, operation: PendingIntent) {
    calls += "set ${name(type)} $at"
  }

  override fun cancel(operation: PendingIntent) {
    calls += "cancel"
  }

  private fun name(type: Int) = if (type == RTC_WAKEUP) "RTC_WAKEUP" else if (type == RTC) "RTC" else "$type"
}
