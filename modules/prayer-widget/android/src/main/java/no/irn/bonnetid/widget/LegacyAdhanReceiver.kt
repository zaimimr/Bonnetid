package no.irn.bonnetid.widget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlin.concurrent.thread

class LegacyAdhanReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val app = context.applicationContext
    when (intent.action) {
      LegacyAdhanBridge.ACTION_ADHAN -> LegacyAdhanBridge.onAdhan(app)
      LegacyAdhanBridge.ACTION_RETRY -> {
        val pending = goAsync()
        thread {
          try {
            LegacyAdhanBridge.onRetry(app)
          } finally {
            pending.finish()
          }
        }
      }
    }
  }
}
