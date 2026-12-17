package no.irn.bonnetid.widget

import android.app.Application
import android.content.Context
import androidx.core.os.LocaleListCompat
import com.facebook.react.modules.i18nmanager.I18nUtil
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

class LayoutDirectionPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context?): List<ApplicationLifecycleListener> =
    listOf(object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) {
        I18nUtil.instance.forceRTL(application, appLanguageIsRtl())
      }
    })

  private fun appLanguageIsRtl(): Boolean {
    val locales = LocaleListCompat.getDefault()
    for (index in 0 until locales.size()) {
      when (locales[index]?.language?.lowercase()) {
        "ar", "ur" -> return true
        "nb", "no", "nn", "en" -> return false
      }
    }
    return false
  }
}
