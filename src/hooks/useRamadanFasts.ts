import { useEffect, useMemo } from 'react';
import { useHijriMonthDays } from '@/api/queries';
import { useActiveDayKeys } from '@/hooks/useActiveDay';
import { useHijriLookahead } from '@/hooks/useHijriSeason';
import { ramadanFastDays, type RamadanFastDay } from '@/lib/fastKaza';
import { parseHijriDate } from '@/lib/hijri';
import { RAMADAN_MONTH, ramadanStatusFrom } from '@/lib/ramadan';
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
  const status = useMemo(() => ramadanStatusFrom(rows, osloToday), [rows, osloToday]);
  const { isoDate: todayIso } = useActiveDayKeys(now);
  const hijriYear = status.isRamadan ? status.hijriYear : null;
  const month = useHijriMonthDays(
    { year: hijriYear ?? 0, month: RAMADAN_MONTH },
    { enabled: hijriYear != null },
  );
  const kaza = useFastKaza((state) => state.kaza);
  const applyExempt = useFastKaza((state) => state.applyExempt);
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
    applyExempt(
      ramadanDays.map((day) => day.isoDate),
      hijriYear,
      exemptSince,
      todayIso,
    );
  }, [ramadanDays, hijriYear, exemptSince, todayIso, applyExempt]);

  const days = useMemo(
    () => ramadanFastDays(kaza, ramadanDays, todayIso),
    [kaza, ramadanDays, todayIso],
  );

  return { isRamadan: status.isRamadan, hijriYear, todayIso, days };
}
