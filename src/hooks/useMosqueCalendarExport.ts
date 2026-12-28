import { useCallback } from 'react';
import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { useMosqueJamatPeriods, usePrayerTimesLoader } from '@/api/queries';
import type { Mosque, PrayerDay } from '@/api/types';
import type { AsrMethodPreference } from '@/store/settings';
import {
  buildCalendarFile,
  CALENDAR_DAYS,
  calendarEvents,
  calendarFileName,
  type CalendarDay,
} from '@/lib/calendarExport';
import { t } from '@/lib/i18n';
import { jummahSlotFor } from '@/lib/jummah';
import { mosqueAddressLine } from '@/lib/mosqueAddress';
import {
  adhanTimesFromSchedule,
  buildDaySchedule,
  jamatTimesForDate,
  mosqueJamatForDate,
} from '@/lib/prayerSchedule';
import { track, trackError } from '@/lib/telemetry';
import { isoDateKey, todayKey } from '@/lib/time';

export const calendarExportAvailable = Platform.OS === 'ios';

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function useMosqueCalendarExport(mosque: Mosque, today: Date, asrMethod: AsrMethodPreference) {
  const loadPrayerTimes = usePrayerTimesLoader();
  const jamatPeriods = useMosqueJamatPeriods(mosque.org_nr).data;

  return useCallback(async () => {
    const locationIso = mosque.location_iso;
    if (!locationIso) return;
    try {
      const lastDay = addDays(today, CALENDAR_DAYS - 1);
      const months = [today, lastDay].filter(
        (date, index, all) => index === 0 || date.getMonth() !== all[0].getMonth(),
      );
      const loaded = await Promise.all(
        months.map((date) =>
          loadPrayerTimes(locationIso, date.getFullYear(), date.getMonth() + 1).catch(
            (): PrayerDay[] => [],
          ),
        ),
      );
      const rows = loaded.flat();

      const days = Array.from({ length: CALENDAR_DAYS }, (_, index): CalendarDay | null => {
        const date = addDays(today, index);
        const row = rows.find((entry) => entry.date === todayKey(date));
        if (!row) return null;
        const isoDate = isoDateKey(date);
        const schedule = buildDaySchedule(row, date, asrMethod);
        const { jamat, jummah } = mosqueJamatForDate(mosque, jamatPeriods, isoDate);
        const jamatTimes = jamatTimesForDate(jamat, isoDate, adhanTimesFromSchedule(schedule), jummah);
        const friday = jummahSlotFor(isoDate, jummah) != null;
        return {
          isoDate,
          prayers: schedule
            .filter((entry) => entry.isPrayer)
            .map((entry) => ({
              name: entry.name,
              label: entry.label,
              jamatLabel: friday && entry.name === 'duhr' ? t('prayer.jumuah') : entry.label,
              at: entry.date,
              jamat: jamatTimes[entry.name],
            })),
        };
      }).filter((day): day is CalendarDay => day !== null);

      const { kind, events } = calendarEvents(days);
      if (events.length === 0) return;

      const file = new File(Paths.cache, calendarFileName(mosque.name));
      file.create({ overwrite: true });
      file.write(
        buildCalendarFile({
          name: mosque.name,
          scope: kind === 'jamat' ? `mosque-${mosque.org_nr}` : `city-${locationIso}`,
          place:
            kind === 'jamat'
              ? [mosque.name, mosque.address ? mosqueAddressLine(mosque.address, mosque.post) : null]
                  .filter(Boolean)
                  .join(', ')
              : null,
          events,
          generatedAt: new Date(),
        }),
      );
      track('mosque_calendar_exported', { orgNr: mosque.org_nr, kind, events: events.length });
      await Share.share({ url: file.uri });
    } catch (error) {
      trackError(error, 'mosque_calendar_export');
    }
  }, [mosque, today, asrMethod, jamatPeriods, loadPrayerTimes]);
}
