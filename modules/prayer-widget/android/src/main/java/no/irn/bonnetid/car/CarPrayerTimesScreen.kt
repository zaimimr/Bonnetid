package no.irn.bonnetid.car

import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.Action
import androidx.car.app.model.ItemList
import androidx.car.app.model.ListTemplate
import androidx.car.app.model.MessageTemplate
import androidx.car.app.model.Row
import androidx.car.app.model.Template
import no.irn.bonnetid.widget.PrayerEntry
import no.irn.bonnetid.widget.PrayerFormat
import no.irn.bonnetid.widget.PrayerSnapshot

/** Today's five prayers. The driving row limit is six, so the day fits without paging. */
class CarPrayerTimesScreen(carContext: CarContext) : Screen(carContext) {
  init {
    lifecycle.addObserver(CarMinuteTicker { invalidate() })
  }

  override fun onGetTemplate(): Template {
    val now = System.currentTimeMillis()
    val snapshot = PrayerSnapshot.load(carContext)
    val strings = CarStrings.of(carContext, snapshot)
    val prayers = snapshot?.dailyPrayers(now).orEmpty().take(CarPlaces.MAX_ROWS)
    if (snapshot == null || prayers.isEmpty()) {
      return MessageTemplate.Builder(strings.noTimesSaved)
        .setTitle(strings.prayerTimes)
        .setHeaderAction(Action.BACK)
        .build()
    }

    val current = snapshot.currentPrayer(now)
    val list = ItemList.Builder()
    prayers.forEach { prayer ->
      list.addItem(row(prayer, snapshot, current, now, strings))
    }

    return ListTemplate.Builder()
      .setSingleList(list.build())
      .setTitle("${strings.prayerTimes} · ${snapshot.locationName}")
      .setHeaderAction(Action.BACK)
      .build()
  }

  private fun row(
    prayer: PrayerEntry,
    snapshot: PrayerSnapshot,
    current: PrayerEntry?,
    now: Long,
    strings: CarStrings,
  ): Row {
    val jamat = prayer.jamat
    val detail = when {
      current != null && prayer.at == current.at -> strings.now
      prayer.at > now -> strings.countdown(prayer.at, now)
      else -> strings.passed
    }
    val jamatText = if (jamat != null && snapshot.hasJamatTimes) {
      " · ${strings.jamat(prayer.isJummah)} ${PrayerFormat.time(jamat)}"
    } else {
      ""
    }

    return Row.Builder()
      .setTitle("${prayer.displayLabel}  ${PrayerFormat.time(prayer.at)}")
      .addText("$detail$jamatText")
      .build()
  }
}
