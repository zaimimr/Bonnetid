package no.irn.bonnetid.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log

private const val TAG = "BonnetidAlarms"
private const val ACTION_ALARM_PROBE = "no.irn.bonnetid.widget.ALARM_PROBE"
private const val EXPO_NOTIFICATIONS_RECEIVER = "expo.modules.notifications.service.NotificationsService"
private const val EXPO_REARM_ACTION = "android.intent.action.QUICKBOOT_POWERON"
private const val PROBE_DELAY_MS = 60 * 60 * 1000L
private const val CLEAR_ATTEMPTS = 10
private const val CLEAR_WAIT_MS = 50L

internal fun tryAlarm(set: () -> Unit): Boolean {
  return try {
    set()
    true
  } catch (error: RuntimeException) {
    Log.w(TAG, "Alarm was not set", error)
    false
  }
}

internal fun recoverFromFullAlarmList(context: Context) {
  if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return
  val alarms = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
  val probe = PendingIntent.getBroadcast(
    context,
    0,
    Intent(ACTION_ALARM_PROBE).setPackage(context.packageName),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )
  fun hasRoom(): Boolean {
    val set = tryAlarm { alarms.set(AlarmManager.RTC, System.currentTimeMillis() + PROBE_DELAY_MS, probe) }
    alarms.cancel(probe)
    return set
  }
  if (hasRoom()) return

  Log.w(TAG, "Alarm list is full, setting all alarms again")
  alarms.cancelAll()
  var attempts = 0
  while (!hasRoom() && attempts < CLEAR_ATTEMPTS) {
    attempts++
    Thread.sleep(CLEAR_WAIT_MS)
  }
  LegacyAdhanBridge.onBoot(context)
  context.sendBroadcast(Intent(EXPO_REARM_ACTION).setClassName(context, EXPO_NOTIFICATIONS_RECEIVER))
}
