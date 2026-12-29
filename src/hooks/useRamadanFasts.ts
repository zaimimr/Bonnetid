import { useEffect, useMemo } from 'react';
import { useHijriMonthDays } from '@/api/queries';
import { useActiveDayKeys } from '@/hooks/useActiveDay';
import { useHijriLookahead } from '@/hooks/useHijriSeason';
import { ramadanFastDays, recentRamadanYear, type RamadanFastDay } from '@/lib/fastKaza';
import { parseHijriDate } from '@/lib/hijri';
import { hijriOn } from '@/lib/hijriSeason';
import { RAMADAN_MONTH } from '@/lib/ramadan';
import { osloDateKey } from '@/lib/time';
import { useFastKaza } from '@/store/fastKaza';
import { useExemptSince } from '@/store/settings';

export type RamadanFasts = {
  isRamadan: boolean;
  hijriYear: number | null;
  todayIso: string;
  days: RamadanFastDay[];
};

export function useRamadanFasts(now: Date): RamadanFasts {
  const rows = useHijriLookahead(now);
  const osloToday = osloDateKey(now);
  const hijriToday = useMemo(() => hijriOn(rows, osloToday), [rows, osloToday]);
  const { isoDate: todayIso } = useActiveDayKeys(now);
  const hijriYear = hijriToday ? recentRamadanYear(hijriToday) : null;
  const month = useHijriMonthDays(
    { year: hijriYear ?? 0, month: RAMADAN_MONTH },
    { enabled: hijriYear != null },
  );
  const kaza = useFastKaza((state) => state.kaza);
  const syncRamadan = useFastKaza((state) => state.syncRamadan);
  const exemptSince = useExemptSince();

  const ramadanDays = useMemo(
    () =>
      hijriYear == null
        ? []
        : (month.data ?? []).map((row) => ({
            isoDate: row.gregorian_date,
            day: parseHijriDate(row.hijri_date)?.day ?? 0,
          })),
    [month.data, hijriYear],
  );

  useEffect(() => {
    if (ramadanDays.length === 0) return;
    syncRamadan(
      ramadanDays.map((day) => day.isoDate),
      exemptSince,
      todayIso,
    );
  }, [ramadanDays, exemptSince, todayIso, syncRamadan]);

  const days = useMemo(
    () => ramadanFastDays(kaza, ramadanDays, todayIso),
    [kaza, ramadanDays, todayIso],
  );

  return { isRamadan: hijriToday?.month === RAMADAN_MONTH, hijriYear, todayIso, days };
}
