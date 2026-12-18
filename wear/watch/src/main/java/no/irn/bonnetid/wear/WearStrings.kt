package no.irn.bonnetid.wear

import android.content.Context
import no.irn.bonnetid.widget.PrayerSnapshot

class WearStrings(private val language: String) {
  private fun pick(nb: String, en: String, ar: String, ur: String): String = when (language) {
    "nb" -> nb
    "ar" -> ar
    "ur" -> ur
    else -> en
  }

  val openPhone get() = pick(
    "Åpne Bønnetid på telefonen",
    "Open Bønnetid on your phone",
    "افتح Bønnetid على هاتفك",
    "اپنے فون پر Bønnetid کھولیں",
  )

  val next get() = pick("Neste", "Next", "التالية", "اگلی")

  fun nextPrayer(label: String, time: String) =
    pick("Neste bønn: $label $time", "Next prayer: $label $time", "الصلاة التالية: $label $time", "اگلی نماز: $label $time")

  fun jamat(isJumuah: Boolean): String =
    if (isJumuah) pick("Jumuah", "Jumuah", "الجمعة", "جمعہ") else pick("Jamat", "Jamaat", "الجماعة", "جماعت")

  fun countdown(to: Long, from: Long): String {
    val seconds = ((to - from) / 1000L).coerceAtLeast(0L)
    val hours = seconds / 3600
    val minutes = (seconds % 3600) / 60
    val span = when {
      hours > 0 -> pick(
        "${hours}t ${minutes}m",
        "${hours}h ${minutes}m",
        "${hours}س ${minutes}د",
        "$hours ${if (hours == 1L) "گھنٹہ" else "گھنٹے"} $minutes منٹ",
      )
      minutes > 0 -> pick("$minutes min", "$minutes min", "${minutes}د", "$minutes منٹ")
      else -> pick("under 1 min", "under 1 min", "أقل من دقيقة", "1 منٹ سے کم")
    }
    return pick("om $span", "in $span", "بعد $span", "$span میں")
  }

  companion object {
    fun of(context: Context, snapshot: PrayerSnapshot?): WearStrings =
      WearStrings(snapshot?.lang ?: deviceLanguage(context))

    private fun deviceLanguage(context: Context): String = when (context.resources.configuration.locales[0].language) {
      "nb", "no", "nn" -> "nb"
      "ar" -> "ar"
      "ur" -> "ur"
      else -> "en"
    }
  }
}
