import { useMemo } from 'react';
import { useMosque, useMosqueJamatPeriods } from '@/api/queries';
import { separateJumuahMosque } from '@/lib/jumuahMosque';
import type { JumuahSource } from '@/lib/prayerSchedule';
import { useSettings, type SavedMosque } from '@/store/settings';

export function useJumuahMosque(daily: SavedMosque | null): {
  mosque: SavedMosque | null;
  source: JumuahSource | null;
} {
  const saved = useSettings((state) => state.jumuahMosque);
  const mosque = separateJumuahMosque(daily, saved);
  const enabled = mosque != null;
  const details = useMosque(mosque?.orgNr ?? '', { enabled });
  const periods = useMosqueJamatPeriods(mosque?.orgNr ?? '', { enabled });
  const source = useMemo(
    () => (enabled ? { mosque: details.data, periods: periods.data } : null),
    [enabled, details.data, periods.data],
  );
  return { mosque, source };
}
