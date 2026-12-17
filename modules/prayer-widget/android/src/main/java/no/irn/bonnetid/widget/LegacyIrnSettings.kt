package no.irn.bonnetid.widget

import android.content.Context
import android.os.Build

data class LegacyIrnSettings(
  val locationIso: String?,
  val mosqueOrgNr: String?,
  val asrMethod: String,
  val adhan: Map<String, String>,
) {
  val enabledPrayers: List<String>
    get() = PRAYERS.filter { adhan[it] != MODE_OFF }

  val soundKey: String
    get() = if (adhan.values.any { it == MODE_ADHAN }) "adhan" else "default"

  fun toMap(): Map<String, Any?> = mapOf(
    "locationIso" to locationIso,
    "mosqueOrgNr" to mosqueOrgNr,
    "asrMethod" to asrMethod,
    "adhan" to adhan,
  )

  companion object {
    const val PREFS = "irn-prefs"
    const val MODE_OFF = "off"
    const val MODE_ADHAN = "adhan"
    const val MODE_BEEP = "beep"
    private const val DEFAULT_LOCATION_ID = 181
    val PRAYERS = listOf("fajr", "duhr", "asr", "maghrib", "isha")

    fun read(context: Context): LegacyIrnSettings? {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      if (prefs.all.isEmpty()) return null
      val locationId = prefs.getInt("locationId", DEFAULT_LOCATION_ID)
      val masjid = prefs.getString("masjidId", null)?.trim().orEmpty()
      val asr = if (prefs.getInt("method2", 0) == 0) "shadow_1x" else "shadow_2x"
      val adhanPrefix = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) "adhanos13" else "adhan"
      val adhan = PRAYERS.mapIndexed { index, prayer ->
        val mode = when (prefs.getInt("$adhanPrefix${index + 1}", 0)) {
          1 -> MODE_ADHAN
          2 -> MODE_BEEP
          else -> MODE_OFF
        }
        prayer to mode
      }.toMap()
      return LegacyIrnSettings(
        locationIso = LegacyIrnLocations.isoFor(locationId),
        mosqueOrgNr = masjid.ifEmpty { null },
        asrMethod = asr,
        adhan = adhan,
      )
    }
  }
}
