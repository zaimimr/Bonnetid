package no.irn.bonnetid.car

import android.content.Context
import no.irn.bonnetid.widget.PrayerSnapshot

class CarStrings(val language: String) {
  private fun pick(nb: String, en: String, ar: String, ur: String): String = when (language) {
    "en" -> en
    "ar" -> ar
    "ur" -> ur
    else -> nb
  }

  private val safeToLook: String
    get() = pick(
      "Se bare på telefonen når det er trygt.",
      "Only look at your phone when it is safe.",
      "لا تنظر إلى هاتفك إلا عندما يكون ذلك آمنًا.",
      "فون کو صرف اس وقت دیکھیں جب ایسا کرنا محفوظ ہو۔",
    )

  val mosques: String
    get() = pick("Moskeer", "Mosques", "المساجد", "مساجد")

  val prayerTimes: String
    get() = pick("Bønnetider", "Prayer times", "مواقيت الصلاة", "نماز کے اوقات")

  fun mosquesNear(place: String): String =
    pick("Moskeer nær $place", "Mosques near $place", "المساجد قرب $place", "$place کے قریب مساجد")

  val now: String
    get() = pick("Nå", "Now", "الآن", "ابھی")

  val passed: String
    get() = pick("Ferdig", "Done", "انتهت", "ختم")

  fun startsIn(countdown: String): String =
    pick("Starter $countdown", "Starts $countdown", "تبدأ $countdown", "$countdown شروع ہوگی")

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

  fun jamat(isJumuah: Boolean): String =
    if (isJumuah) pick("Jumuah", "Jumuah", "الجمعة", "جمعہ") else pick("Jamaat", "Jamaat", "الجماعة", "جماعت")

  fun prayerLabel(kind: String): String = when (kind) {
    "fajr" -> pick("Fajr", "Fajr", "الفجر", "فجر")
    "fajr_endtime" -> pick("Fajr slutter", "Sunrise", "الشروق", "طلوع آفتاب")
    "duhr" -> pick("Dhuhr", "Dhuhr", "الظهر", "ظہر")
    "asr" -> pick("Asr", "Asr", "العصر", "عصر")
    "maghrib" -> pick("Maghrib", "Maghrib", "المغرب", "مغرب")
    "isha" -> pick("Isha", "Isha", "العشاء", "عشاء")
    else -> kind
  }

  val loading: String
    get() = pick(
      "Henter bønnetider …",
      "Loading prayer times …",
      "جارٍ تحميل مواقيت الصلاة …",
      "نماز کے اوقات لوڈ ہو رہے ہیں …",
    )

  val offline: String
    get() = pick(
      "Fant ingen bønnetider. Sjekk at bilen har nett og posisjon.",
      "No prayer times found. Check that the car has internet and location.",
      "لم يتم العثور على مواقيت الصلاة. تأكد من اتصال السيارة بالإنترنت وتفعيل الموقع.",
      "نماز کے اوقات نہیں ملے۔ چیک کریں کہ گاڑی میں انٹرنیٹ اور مقام آن ہے۔",
    )

  val noDataOnPhone: String
    get() = pick(
      "Åpne Bønnetid på telefonen én gang når bilen står parkert, så henter bilen bønnetidene derfra.",
      "Open Bønnetid on your phone once while the car is parked, and the car gets the prayer times from there.",
      "افتح Bønnetid على هاتفك مرة واحدة والسيارة متوقفة، لتحصل السيارة على مواقيت الصلاة منه.",
      "گاڑی کھڑی ہو تو فون پر ایک بار Bønnetid کھولیں، پھر گاڑی وہیں سے نماز کے اوقات لے لے گی۔",
    ) + " " + safeToLook

  val noTimesSaved: String
    get() = pick(
      "Ingen bønnetider lagret ennå.",
      "No prayer times saved yet.",
      "لا توجد مواقيت صلاة محفوظة بعد.",
      "ابھی کوئی نماز کے اوقات محفوظ نہیں ہیں۔",
    )

  val noOrigin: String
    get() = pick(
      "Slå på posisjon i bilen for å se moskeene nærmest deg.",
      "Turn on location in the car to see the mosques nearest you.",
      "فعّل الموقع في السيارة لرؤية أقرب المساجد إليك.",
      "اپنے قریب ترین مساجد دیکھنے کے لیے گاڑی میں مقام آن کریں۔",
    )

  val noMosques: String
    get() = pick(
      "Fant ingen moskeer. Sjekk at bilen har nett.",
      "No mosques found. Check that the car has internet.",
      "لم يتم العثور على مساجد. تأكد من اتصال السيارة بالإنترنت.",
      "کوئی مسجد نہیں ملی۔ چیک کریں کہ گاڑی میں انٹرنیٹ ہے۔",
    )

  val noMosquesOnPhone: String
    get() = pick(
      "Åpne Bønnetid på telefonen når bilen står parkert, så hentes moskeene.",
      "Open Bønnetid on your phone while the car is parked to get the mosques.",
      "افتح Bønnetid على هاتفك والسيارة متوقفة لتحميل المساجد.",
      "مساجد حاصل کرنے کے لیے گاڑی کھڑی ہو تو فون پر Bønnetid کھولیں۔",
    ) + " " + safeToLook

  val locationOnPhone: String
    get() = pick(
      "Gi tilgang til posisjon på telefonen når bilen står parkert, så ser du moskeene nærmest deg.",
      "Allow location on your phone while the car is parked to see the mosques nearest you.",
      "اسمح بالوصول إلى الموقع على هاتفك والسيارة متوقفة لرؤية أقرب المساجد إليك.",
      "اپنے قریب ترین مساجد دیکھنے کے لیے گاڑی کھڑی ہو تو فون پر مقام کی اجازت دیں۔",
    ) + " " + safeToLook

  val allow: String
    get() = pick("Gi tilgang", "Allow", "السماح", "اجازت دیں")

  val notNow: String
    get() = pick("Ikke nå", "Not now", "ليس الآن", "ابھی نہیں")

  val noNavigationApp: String
    get() = pick(
      "Fant ingen navigasjonsapp",
      "No navigation app found",
      "لم يتم العثور على تطبيق ملاحة",
      "کوئی نیویگیشن ایپ نہیں ملی",
    )

  companion object {
    fun of(context: Context, snapshot: PrayerSnapshot?): CarStrings =
      CarStrings(snapshot?.lang ?: deviceLanguage(context))

    fun deviceLanguage(context: Context): String = when (context.resources.configuration.locales[0].language) {
      "nb", "no", "nn" -> "nb"
      "ar" -> "ar"
      "ur" -> "ur"
      else -> "en"
    }
  }
}
