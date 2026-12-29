import { useEffect, useMemo, useRef } from 'react';
import { useClockStyle } from '@/hooks/useClock';
import { useHijriLookahead } from '@/hooks/useHijriSeason';
import { usePrayerMonth, zoneFor } from '@/hooks/usePrayerMonth';
import {
  fastOccasionsFrom,
  mergeFastingReminders,
  occasionFastingReminders,
  ramadanFastingReminders,
  eveningReminderAt,
  type FastingReminder,
  type FastToggles,
  type RamadanFastingDay,
} from '@/lib/fasting';
import { displayClock } from '@/lib/clock';
import { NOTABLE_NIGHTS } from '@/lib/hijriNights';
import { RAMADAN_SEASON, seasonDayNumbers } from '@/lib/hijriSeason';
import {
  cancelFastingNotifications,
  scheduleFastingReminders,
} from '@/lib/fastingNotifications';
import {
  preferSpecialDays,
  specialDayKey,
  specialDayTitle,
  specialDaysFrom,
} from '@/lib/specialDayReminders';
import {
  formatZonedClock,
  isoDateKey,
  osloDateKey,
  osloDayStart,
  parseDayKey,
  wallClockToDate,
} from '@/lib/time';
import { useActiveLocation, useSettings } from '@/store/settings';

export function useFastingReminders(now: Date) {
  const notificationsEnabled = useSettings((state) => state.notificationsEnabled);
  const ramadanEnabled = useSettings((state) => state.ramadanRemindersEnabled);
  const arafahEnabled = useSettings((state) => state.dhulHijjahRemindersEnabled);
  const voluntaryFasts = useSettings((state) => state.voluntaryFasts);
  const specialDaysEnabled = useSettings((state) => state.specialDayRemindersEnabled);
  const location = useActiveLocation();
  const zone = zoneFor(location);
  const clockStyle = useClockStyle();

  const today = osloDayStart(now);
  const todayIso = osloDateKey(now);
  const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1);

  const currentMonth = usePrayerMonth(location, today.getFullYear(), today.getMonth() + 1);
  const nextMonth = usePrayerMonth(
    location,
    nextMonthStart.getFullYear(),
    nextMonthStart.getMonth() + 1,
  );
  const hijriRows = useHijriLookahead(now);

  const toggles = useMemo<FastToggles>(
    () => ({
      arafah: notificationsEnabled && arafahEnabled,
      ashura: notificationsEnabled && voluntaryFasts.ashura,
      whiteDays: notificationsEnabled && voluntaryFasts.whiteDays,
      mondayThursday: notificationsEnabled && voluntaryFasts.mondayThursday,
    }),
    [notificationsEnabled, arafahEnabled, voluntaryFasts],
  );

  const reminders = useMemo<FastingReminder[]>(() => {
    const suhoorEnabled = notificationsEnabled && ramadanEnabled;
    const ramadanDays = suhoorEnabled
      ? seasonDayNumbers(hijriRows, RAMADAN_SEASON)
      : new Map<string, number>();
    const fastingDays: RamadanFastingDay[] = [];
    const seenDates = new Set<string>();

    if (ramadanDays.size > 0) {
      for (const row of [...(currentMonth.data ?? []), ...(nextMonth.data ?? [])]) {
        if (!row.fajr) continue;
        const dayStart = parseDayKey(row.date);
        const isoDate = isoDateKey(dayStart);
        if (seenDates.has(isoDate)) continue;
        const dayOfRamadan = ramadanDays.get(isoDate);
        if (dayOfRamadan == null) continue;
        const fajrAt = wallClockToDate(dayStart, row.fajr, zone);
        if (Number.isNaN(fajrAt.getTime())) continue;
        seenDates.add(isoDate);
        fastingDays.push({
          isoDate,
          dayOfRamadan,
          fajrAt,
          fajrClock: displayClock(formatZonedClock(fajrAt, zone), clockStyle),
        });
      }
    }

    const occasions = fastOccasionsFrom(hijriRows, toggles, todayIso);

    const specialDays =
      notificationsEnabled && specialDaysEnabled
        ? specialDaysFrom(hijriRows, NOTABLE_NIGHTS, todayIso)
        : [];
    const specialReminders = specialDays.map<FastingReminder>((day) => ({
      isoDate: day.isoDate,
      key: specialDayKey(day.isoDate),
      title: specialDayTitle(day),
      body: '',
      fireAt: eveningReminderAt(day.isoDate),
    }));

    return mergeFastingReminders(
      ramadanFastingReminders(fastingDays, location.name),
      preferSpecialDays(occasionFastingReminders(occasions), specialReminders),
    );
  }, [
    notificationsEnabled,
    ramadanEnabled,
    specialDaysEnabled,
    hijriRows,
    toggles,
    todayIso,
    zone,
    clockStyle,
    currentMonth.data,
    nextMonth.data,
    location.name,
  ]);

  const lastSyncKey = useRef('');

  useEffect(() => {
    const syncKey = [
      todayIso,
      location.iso,
      location.name,
      reminders.length,
      reminders.map((reminder) => reminder.key ?? reminder.isoDate).join(','),
    ].join('|');
    if (syncKey === lastSyncKey.current) return;
    lastSyncKey.current = syncKey;

    if (reminders.length === 0) {
      cancelFastingNotifications().catch(() => {});
      return;
    }

    scheduleFastingReminders(reminders).catch(() => {});
  }, [todayIso, location.iso, location.name, reminders]);
}
