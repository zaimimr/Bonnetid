package no.irn.bonnetid.widget

import android.content.Context

class BridgeStrings(context: Context) {
  private val language = when (context.resources.configuration.locales[0].language) {
    "nb", "no", "nn" -> "nb"
    "ar" -> "ar"
    "ur" -> "ur"
    "en" -> "en"
    else -> "en"
  }

  private fun pick(nb: String, en: String, ar: String, ur: String): String = when (language) {
    "en" -> en
    "ar" -> ar
    "ur" -> ur
    else -> nb
  }

  val channelName: String
    get() = pick("Adhan", "Adhan", "الأذان", "اذان")

  val beepChannelName: String
    get() = pick("Bønnevarsel", "Prayer alert", "تنبيه الصلاة", "نماز کی اطلاع")

  val reminderChannelName: String
    get() = pick("Påminnelser", "Reminders", "تذكيرات", "یاد دہانیاں")

  fun prayerLabel(prayer: String): String = when (prayer) {
    "fajr" -> pick("Fajr", "Fajr", "الفجر", "فجر")
    "duhr" -> pick("Dhuhr", "Dhuhr", "الظهر", "ظہر")
    "asr" -> pick("Asr", "Asr", "العصر", "عصر")
    "maghrib" -> pick("Maghrib", "Maghrib", "المغرب", "مغرب")
    else -> pick("Isha", "Isha", "العشاء", "عشاء")
  }

  fun adhanBody(label: String, place: String?): String {
    val start = if (place == null) {
      pick("Det er tid for $label.", "It is time for $label.", "حان وقت $label.", "$label کا وقت ہو گیا ہے۔")
    } else {
      pick(
        "Det er tid for $label i $place.",
        "It is time for $label in $place.",
        "حان وقت $label في $place.",
        "$place میں $label کا وقت ہو گیا ہے۔",
      )
    }
    val keep = pick(
      "Åpne Bønnetid én gang for å beholde adhan.",
      "Open Bønnetid once to keep adhan on.",
      "افتح التطبيق مرة واحدة لإبقاء الأذان مفعّلًا.",
      "اذان جاری رکھنے کے لیے ایپ ایک بار کھولیں۔",
    )
    return "$start $keep"
  }

  val reminderTitle: String
    get() = pick("Slå på adhan igjen", "Turn adhan back on", "أعد تشغيل الأذان", "اذان دوبارہ چالو کریں")

  val reminderBody: String
    get() = pick(
      "Åpne Bønnetid én gang for å velge sted og slå på adhan igjen.",
      "Open Bønnetid once to choose your place and turn adhan back on.",
      "افتح التطبيق مرة واحدة لاختيار مكانك وإعادة تشغيل الأذان.",
      "اپنی جگہ منتخب کرنے اور اذان دوبارہ چالو کرنے کے لیے ایپ ایک بار کھولیں۔",
    )
}
