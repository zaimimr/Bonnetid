import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { PrayerDay } from '@/api/types';
import { buildDaySchedule, nextPrayerDay, type PrayerName } from '@/lib/prayerSchedule';
import {
  cancelPrayerNotifications,
  hasNotificationPermission,
  syncPrayerNotifications,
  type ScheduledPrayer,
} from '@/lib/notifications';
import { buildPrayerReminders, type ScheduleDay } from '@/lib/prayerReminders';
import { planVisitDays } from '@/lib/homeCity';
import { prayerSoundKey } from '@/lib/prayerBell';
import { createSyncGate } from '@/lib/syncGate';
import { trackError } from '@/lib/telemetry';
import { isoDateKey, parseDayKey } from '@/lib/time';
import { useClockStyle } from '@/hooks/useClock';
import { useAsrMethodIn, useEffectiveAsrMethod } from '@/hooks/useEffectiveAsrMethod';
import { useEffectiveCalculationMethod } from '@/hooks/useEffectiveCalculationMethod';
import { usePrayerMonth, zoneFor } from '@/hooks/usePrayerMonth';
import { useHomeCity } from '@/store/homeCity';
import { usePrayerLog } from '@/store/prayerLog';
import { useSession } from '@/store/session';
import {
  NOTIFIABLE_PRAYERS,
  useActiveLocation,
  useExemptMode,
  useSettings,
} from '@/store/settings';

export function useNotificationScheduler() {
  const enabled = useSettings((state) => state.notificationsEnabled);
  const sound = useSettings((state) => state.notificationSound);
  const notificationPrayers = useSettings((state) => state.notificationPrayers);
  const prayerSounds = useSettings((state) => state.notificationPrayerSounds);
  const endReminderEnabled = useSettings((state) => state.endReminderEnabled);
  const trackerEnabled = useSettings((state) => state.prayerTrackerEnabled);
  const exempt = useExemptMode();
  const log = usePrayerLog((state) => state.log);
  const asrMethod = useEffectiveAsrMethod();
  const location = useActiveLocation();
  const calculationMethod = useEffectiveCalculationMethod(location);
  const zone = zoneFor(location);
  const clockStyle = useClockStyle();

  const today = new Date();
  const todayIso = isoDateKey(today);
  const nextMonthDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const currentMonth = usePrayerMonth(location, today.getFullYear(), today.getMonth() + 1);
  const nextMonth = usePrayerMonth(location, nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1);

  const home = useHomeCity(location);
  const homeLocation = home ?? location;
  const homeAsrMethod = useAsrMethodIn(homeLocation.iso);
  const homeCurrentMonth = usePrayerMonth(homeLocation, today.getFullYear(), today.getMonth() + 1);
  const homeNextMonth = usePrayerMonth(
    homeLocation,
    nextMonthDate.getFullYear(),
    nextMonthDate.getMonth() + 1,
  );

  const gate = useRef(createSyncGate());
  const [retries, setRetries] = useState(0);
  const [permissionGranted, setPermissionGranted] = useState(false);

  useEffect(() => {
    const check = () => {
      hasNotificationPermission().then(setPermissionGranted, () => {});
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      check();
      if (gate.current.reopen()) setRetries((count) => count + 1);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const dataReady = currentMonth.data != null;
    if (!dataReady) return;

    const prayersKey = NOTIFIABLE_PRAYERS.filter((prayer) => notificationPrayers[prayer])
      .map((prayer) => `${prayer}:${prayerSoundKey(sound, prayerSounds[prayer])}`)
      .join(',');
    const marksKey = Object.entries(log)
      .filter(([key]) => key >= todayIso)
      .map(([key, entry]) => `${key}:${entry.status}`)
      .sort()
      .join(',');
    const syncKey = [
      enabled,
      permissionGranted,
      sound,
      prayersKey,
      endReminderEnabled,
      trackerEnabled,
      exempt,
      marksKey,
      todayIso,
      location.iso,
      location.lat,
      location.lon,
      zone,
      calculationMethod,
      asrMethod,
      currentMonth.dataUpdatedAt,
      nextMonth.dataUpdatedAt,
      home?.iso,
      homeAsrMethod,
      homeCurrentMonth.dataUpdatedAt,
      homeNextMonth.dataUpdatedAt,
      clockStyle,
    ].join('|');
    const syncGate = gate.current;
    if (!syncGate.enter(syncKey)) return;
    const onFailure = (error: unknown) => {
      syncGate.fail(syncKey);
      trackError(error, 'notification-sync');
    };

    if (!enabled) {
      cancelPrayerNotifications().catch(onFailure);
      return;
    }

    const now = new Date();
    const scheduleDays = (rows: PrayerDay[], method: typeof asrMethod): ScheduleDay[] =>
      rows.map((day) => {
        const dayStart = parseDayKey(day.date);
        return {
          isoDate: isoDateKey(dayStart),
          schedule: buildDaySchedule(day, dayStart, method, zone, nextPrayerDay(rows, day)),
        };
      });
    const visitDays = scheduleDays(
      [...(currentMonth.data ?? []), ...(nextMonth.data ?? [])],
      asrMethod,
    );
    const planned = home
      ? planVisitDays(
          visitDays,
          scheduleDays(
            [...(homeCurrentMonth.data ?? []), ...(homeNextMonth.data ?? [])],
            homeAsrMethod,
          ),
          todayIso,
        )
      : visitDays.map((day) => ({ day, home: false }));
    const days = planned.map((entry) => entry.day);

    const isEnabled = (prayer: PrayerName) =>
      prayer !== 'fajr_endtime' && notificationPrayers[prayer];

    const adhan: ScheduledPrayer[] = planned.flatMap(({ day, home: atHome }) =>
      day.schedule
        .filter(
          (entry) =>
            entry.isPrayer && isEnabled(entry.name) && entry.date.getTime() > now.getTime(),
        )
        .map((entry) => ({
          isoDate: day.isoDate,
          entry,
          locationName: atHome ? home?.name : undefined,
          soundKey:
            entry.name === 'fajr_endtime' ? sound : prayerSoundKey(sound, prayerSounds[entry.name]),
        })),
    );

    const reminders = endReminderEnabled && !exempt
      ? buildPrayerReminders(days, trackerEnabled ? log : {}, now, isEnabled)
      : [];

    syncPrayerNotifications({
      adhan,
      reminders,
      locationName: location.name,
      zone,
      soundKey: sound,
      markActions: trackerEnabled && !exempt,
      clockStyle,
    }).then(() => useSession.getState().markNotificationsSynced(), onFailure);
  }, [
    retries,
    enabled,
    permissionGranted,
    sound,
    notificationPrayers,
    prayerSounds,
    endReminderEnabled,
    trackerEnabled,
    exempt,
    log,
    todayIso,
    asrMethod,
    zone,
    calculationMethod,
    location.iso,
    location.name,
    location.lat,
    location.lon,
    currentMonth.data,
    currentMonth.dataUpdatedAt,
    nextMonth.data,
    nextMonth.dataUpdatedAt,
    home,
    homeAsrMethod,
    homeCurrentMonth.data,
    homeCurrentMonth.dataUpdatedAt,
    homeNextMonth.data,
    homeNextMonth.dataUpdatedAt,
    clockStyle,
  ]);
}
