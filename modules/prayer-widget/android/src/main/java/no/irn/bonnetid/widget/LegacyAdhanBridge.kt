package no.irn.bonnetid.widget

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import org.json.JSONArray
import org.json.JSONObject

object LegacyAdhanBridge {
  const val ACTION_ADHAN = "no.irn.bonnetid.widget.LEGACY_ADHAN"
  const val ACTION_RETRY = "no.irn.bonnetid.widget.LEGACY_RETRY"

  private const val TAG = "BonnetidBridge"
  private const val PREFS = "legacy_adhan_bridge"
  private const val KEY_STOPPED = "stopped"
  private const val KEY_QUEUE = "queue"
  private const val KEY_PLACE = "place"
  private const val KEY_REMINDERS = "reminders"
  private const val ADHAN_CHANNEL = "irn-update-adhan"
  private const val BEEP_CHANNEL = "irn-update-beep"
  private const val REMINDER_CHANNEL = "irn-update-reminder"
  private val BRIDGE_CHANNELS = listOf(ADHAN_CHANNEL, BEEP_CHANNEL, REMINDER_CHANNEL)
  private const val ADHAN_REQUEST = 8131
  private const val RETRY_REQUEST = 8132
  private const val ADHAN_NOTIFICATION_BASE = 8140
  private const val REMINDER_NOTIFICATION = 8139
  private const val BRIDGE_DAYS = 30
  private const val MAX_REMINDERS = 3
  private const val FIRST_RETRY_MS = 2 * 60 * 60 * 1000L
  private const val NEXT_RETRY_MS = 24 * 60 * 60 * 1000L
  private const val LATE_LIMIT_MS = 30 * 60 * 1000L
  private const val OSLO = "Europe/Oslo"
  private val OLD_CHANNELS = listOf("no.irn.prayertimes", "IRN-channel", "fcm_fallback_notification_channel")

  private data class Entry(val at: Long, val prayer: String)

  fun onPackageReplaced(context: Context) {
    val settings = activeSettings(context) ?: return
    removeOldChannels(context)
    if (!refresh(context, settings)) scheduleRetry(context, FIRST_RETRY_MS)
  }

  fun onRetry(context: Context) {
    val settings = activeSettings(context) ?: return
    if (refresh(context, settings)) return
    val prefs = prefs(context)
    val reminders = prefs.getInt(KEY_REMINDERS, 0)
    if (reminders >= MAX_REMINDERS) return
    postReminder(context)
    prefs.edit().putInt(KEY_REMINDERS, reminders + 1).apply()
    if (reminders + 1 < MAX_REMINDERS) scheduleRetry(context, NEXT_RETRY_MS)
  }

  fun onAdhan(context: Context) {
    val settings = activeSettings(context) ?: return
    val now = System.currentTimeMillis()
    val queue = loadQueue(context)
    val due = queue.filter { it.at <= now + 60_000 }
    due.filter { now - it.at <= LATE_LIMIT_MS }.forEach { postAdhan(context, settings, it) }
    val rest = queue.filter { it.at > now + 60_000 }
    saveQueue(context, rest)
    if (rest.isEmpty()) scheduleRetry(context, 0) else arm(context, rest.first())
  }

  fun onBoot(context: Context) {
    activeSettings(context) ?: return
    val next = loadQueue(context).firstOrNull { it.at > System.currentTimeMillis() }
    if (next != null) arm(context, next) else scheduleRetry(context, 10 * 60 * 1000L)
  }

  fun stop(context: Context) {
    prefs(context).edit().putBoolean(KEY_STOPPED, true).remove(KEY_QUEUE).apply()
    alarmManager(context)?.let { alarms ->
      alarms.cancel(pending(context, ACTION_ADHAN, ADHAN_REQUEST))
      alarms.cancel(pending(context, ACTION_RETRY, RETRY_REQUEST))
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      notificationManager(context)?.let { manager -> BRIDGE_CHANNELS.forEach { manager.deleteNotificationChannel(it) } }
    }
  }

  private fun activeSettings(context: Context): LegacyIrnSettings? {
    if (prefs(context).getBoolean(KEY_STOPPED, false)) return null
    val settings = LegacyIrnSettings.read(context) ?: return null
    if (settings.locationIso == null || settings.enabledPrayers.isEmpty()) return null
    if (notificationManager(context)?.areNotificationsEnabled() != true) return null
    return settings
  }

  private fun refresh(context: Context, settings: LegacyIrnSettings): Boolean {
    val iso = settings.locationIso ?: return false
    return try {
      val rows = fetchDays(iso)
      val entries = buildEntries(rows, settings)
      if (entries.isEmpty()) return false
      val place = fetchPlaceName(iso)
      prefs(context).edit().putString(KEY_PLACE, place).apply()
      saveQueue(context, entries)
      arm(context, entries.first())
      true
    } catch (error: Exception) {
      Log.w(TAG, "Klarte ikke hente bønnetider etter oppdateringen", error)
      false
    }
  }

  private fun buildEntries(rows: JSONArray, settings: LegacyIrnSettings): List<Entry> {
    val now = System.currentTimeMillis()
    val enabled = settings.enabledPrayers.toSet()
    val asrColumn = settings.asrMethod
    val entries = mutableListOf<Entry>()
    for (index in 0 until rows.length()) {
      val row = rows.getJSONObject(index)
      val date = row.optString("date")
      var previous = 0L
      for (prayer in LegacyIrnSettings.PRAYERS) {
        val column = if (prayer == "asr") asrColumn else prayer
        val clock = clock(row, column) ?: clock(row, prayer) ?: continue
        var at = instant(date, clock) ?: continue
        if (at < previous) at += 24 * 60 * 60 * 1000L
        previous = at
        if (prayer in enabled && at > now) entries.add(Entry(at, prayer))
      }
    }
    return entries.sortedBy { it.at }
  }

  private fun postAdhan(context: Context, settings: LegacyIrnSettings, entry: Entry) {
    val manager = notificationManager(context) ?: return
    val channel = if (settings.adhan[entry.prayer] == LegacyIrnSettings.MODE_ADHAN) ADHAN_CHANNEL else BEEP_CHANNEL
    ensureChannel(context, manager, channel)
    val strings = BridgeStrings(context)
    val label = strings.prayerLabel(entry.prayer)
    val place = prefs(context).getString(KEY_PLACE, null)
    val notification = builder(context, channel)
      .setContentTitle("$label ${clockText(entry.at)}")
      .setContentText(strings.adhanBody(label, place))
      .setStyle(Notification.BigTextStyle().bigText(strings.adhanBody(label, place)))
      .build()
    manager.notify(ADHAN_NOTIFICATION_BASE + LegacyIrnSettings.PRAYERS.indexOf(entry.prayer), notification)
  }

  private fun postReminder(context: Context) {
    val manager = notificationManager(context) ?: return
    ensureChannel(context, manager, REMINDER_CHANNEL)
    val strings = BridgeStrings(context)
    val notification = builder(context, REMINDER_CHANNEL)
      .setContentTitle(strings.reminderTitle)
      .setContentText(strings.reminderBody)
      .setStyle(Notification.BigTextStyle().bigText(strings.reminderBody))
      .build()
    manager.notify(REMINDER_NOTIFICATION, notification)
  }

  private fun builder(context: Context, channel: String): Notification.Builder {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(context, channel)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context)
        .setPriority(if (channel == REMINDER_CHANNEL) Notification.PRIORITY_DEFAULT else Notification.PRIORITY_HIGH)
        .setSound(soundUri(context, channel))
    }
    return builder
      .setSmallIcon(R.drawable.prayer_widget_status_icon)
      .setAutoCancel(true)
      .setCategory(Notification.CATEGORY_REMINDER)
      .setContentIntent(openAppIntent(context))
  }

  private fun ensureChannel(context: Context, manager: NotificationManager, id: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    if (manager.getNotificationChannel(id) != null) return
    val strings = BridgeStrings(context)
    val attributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val channel = when (id) {
      ADHAN_CHANNEL -> NotificationChannel(id, strings.channelName, NotificationManager.IMPORTANCE_HIGH)
      BEEP_CHANNEL -> NotificationChannel(id, strings.beepChannelName, NotificationManager.IMPORTANCE_HIGH)
      else -> NotificationChannel(id, strings.reminderChannelName, NotificationManager.IMPORTANCE_DEFAULT)
    }
    channel.setSound(soundUri(context, id), attributes)
    manager.createNotificationChannel(channel)
  }

  private fun soundUri(context: Context, channel: String): Uri =
    if (channel == ADHAN_CHANNEL) {
      Uri.parse("${ContentResolver.SCHEME_ANDROID_RESOURCE}://${context.packageName}/raw/adhan_full")
    } else {
      Settings.System.DEFAULT_NOTIFICATION_URI
    }

  private fun removeOldChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = notificationManager(context) ?: return
    OLD_CHANNELS.forEach { manager.deleteNotificationChannel(it) }
  }

  private fun arm(context: Context, entry: Entry) {
    val alarms = alarmManager(context) ?: return
    schedule(alarms, entry.at, pending(context, ACTION_ADHAN, ADHAN_REQUEST))
  }

  private fun scheduleRetry(context: Context, delay: Long) {
    val alarms = alarmManager(context) ?: return
    schedule(alarms, System.currentTimeMillis() + delay, pending(context, ACTION_RETRY, RETRY_REQUEST))
  }

  private fun schedule(alarms: AlarmManager, at: Long, operation: PendingIntent) {
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
    tryAlarm {
      if (exact) {
        alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, operation)
      } else {
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, operation)
      }
    }
  }

  private fun pending(context: Context, action: String, request: Int): PendingIntent {
    val intent = Intent(context, LegacyAdhanReceiver::class.java).setAction(action)
    return PendingIntent.getBroadcast(
      context,
      request,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun openAppIntent(context: Context): PendingIntent? {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(
      context,
      ADHAN_REQUEST,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun loadQueue(context: Context): List<Entry> {
    val raw = prefs(context).getString(KEY_QUEUE, null) ?: return emptyList()
    return try {
      val array = JSONArray(raw)
      (0 until array.length()).map {
        val item = array.getJSONObject(it)
        Entry(item.getLong("at"), item.getString("prayer"))
      }
    } catch (error: Exception) {
      emptyList()
    }
  }

  private fun saveQueue(context: Context, entries: List<Entry>) {
    val array = JSONArray()
    entries.forEach { array.put(JSONObject().put("at", it.at).put("prayer", it.prayer)) }
    prefs(context).edit().putString(KEY_QUEUE, array.toString()).apply()
  }

  private fun fetchDays(iso: String): JSONArray {
    val columns = "date,fajr,duhr,asr,shadow_1x,shadow_2x,maghrib,isha"
    val rows = getJson(
      "prayertime?select=$columns&location_iso=eq.${encode(iso)}" +
        "&date=gte.${dayKey(0)}&date=lte.${dayKey(BRIDGE_DAYS)}&order=date.asc,prayer_method.asc",
    )
    val deduped = JSONArray()
    var lastDate: String? = null
    for (index in 0 until rows.length()) {
      val row = rows.getJSONObject(index)
      val date = row.optString("date")
      if (date == lastDate) continue
      lastDate = date
      deduped.put(row)
    }
    return deduped
  }

  private fun fetchPlaceName(iso: String): String? {
    return try {
      val rows = getJson("location_t?select=location_name&location_iso=eq.${encode(iso)}")
      if (rows.length() == 0) null else rows.getJSONObject(0).optString("location_name").trim().ifEmpty { null }
    } catch (error: Exception) {
      null
    }
  }

  private fun getJson(query: String): JSONArray {
    val connection = URL("${BuildConfig.SUPABASE_URL}/rest/v1/$query").openConnection() as HttpURLConnection
    try {
      connection.connectTimeout = 4_000
      connection.readTimeout = 5_000
      connection.setRequestProperty("apikey", BuildConfig.SUPABASE_KEY)
      connection.setRequestProperty("Authorization", "Bearer ${BuildConfig.SUPABASE_KEY}")
      connection.setRequestProperty("Accept", "application/json")
      if (connection.responseCode !in 200..299) throw IllegalStateException("HTTP ${connection.responseCode}")
      return JSONArray(connection.inputStream.bufferedReader().use { it.readText() })
    } finally {
      connection.disconnect()
    }
  }

  private fun encode(value: String): String = URLEncoder.encode(value, "UTF-8")

  private fun clock(row: JSONObject, key: String): String? {
    if (row.isNull(key)) return null
    val value = row.optString(key).trim()
    return if (value.length >= 5) value.substring(0, 5) else null
  }

  private fun instant(date: String, clock: String): Long? {
    return try {
      val formatter = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US)
      formatter.timeZone = TimeZone.getTimeZone(OSLO)
      formatter.parse("$date $clock")?.time
    } catch (error: Exception) {
      null
    }
  }

  private fun clockText(at: Long): String {
    val formatter = SimpleDateFormat("HH:mm", Locale.US)
    formatter.timeZone = TimeZone.getTimeZone(OSLO)
    return formatter.format(at)
  }

  private fun dayKey(offset: Int): String {
    val calendar = Calendar.getInstance(TimeZone.getTimeZone(OSLO))
    calendar.add(Calendar.DAY_OF_YEAR, offset)
    val formatter = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    formatter.timeZone = TimeZone.getTimeZone(OSLO)
    return formatter.format(calendar.time)
  }

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun alarmManager(context: Context): AlarmManager? =
    context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager

  private fun notificationManager(context: Context): NotificationManager? =
    context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
}
