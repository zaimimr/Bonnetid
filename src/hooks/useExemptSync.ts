import { useEffect } from 'react';
import { useActiveDayKeys } from '@/hooks/useActiveDay';
import { usePrayerDay } from '@/hooks/usePrayerDay';
import { usePrayerLog } from '@/store/prayerLog';
import { useExemptSince } from '@/store/settings';

export function useExemptSync(now: Date) {
  const since = useExemptSince();
  const log = usePrayerLog((state) => state.log);
  const markExempt = usePrayerLog((state) => state.markExempt);
  const { isoDate: todayIso } = useActiveDayKeys(now);
  const { todaySchedule } = usePrayerDay(now);

  useEffect(() => {
    if (!since || !usePrayerLog.persist.hasHydrated()) return;
    markExempt(since, todayIso, todaySchedule, now);
  }, [since, log, markExempt, todayIso, todaySchedule, now]);
}
