package no.irn.bonnetid.widget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlin.concurrent.thread

class PrayerBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      -> {
        val app = context.applicationContext
        PrayerAppWidget.updateAll(app)
        PrayerDayWidget.updateAll(app)
        PrayerTimelineWidget.updateAll(app)
        PrayerHijriWidget.updateAll(app)
        PrayerJamatWidget.updateAll(app)
        PrayerTrackerWidget.updateAll(app)
        PrayerStatusNotifier.sync(app)
        PrayerShortcuts.update(app)
        if (intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
          val pending = goAsync()
          thread {
            try {
              LegacyAdhanBridge.onPackageReplaced(app)
            } finally {
              pending.finish()
            }
          }
        } else {
          LegacyAdhanBridge.onBoot(app)
        }
      }
      PrayerShortcuts.ACTION_REFRESH -> PrayerShortcuts.update(context.applicationContext)
    }
  }
}
