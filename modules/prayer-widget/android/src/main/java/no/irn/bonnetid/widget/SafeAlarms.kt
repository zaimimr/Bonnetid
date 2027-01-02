package no.irn.bonnetid.widget

import android.util.Log

internal fun tryAlarm(set: () -> Unit): Boolean {
  return try {
    set()
    true
  } catch (error: RuntimeException) {
    Log.w("BonnetidAlarms", "Alarm was not set", error)
    false
  }
}
