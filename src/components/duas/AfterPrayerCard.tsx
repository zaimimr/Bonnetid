import { FeaturedCategoryCard } from '@/components/duas/DuaHub';
import { useFeature, useOptInFeature } from '@/hooks/useFeature';
import { categoryById, daytimeDuaCategory, prayedRecently } from '@/lib/duas';
import type { PrayerEntry } from '@/lib/prayerSchedule';
import { usePrayerLog } from '@/store/prayerLog';

export function AfterPrayerCard({ now, schedule }: { now: Date; schedule: PrayerEntry[] }) {
  const duasEnabled = useFeature('duas');
  const daytimeEnabled = useOptInFeature('dua-morning-evening');
  const log = usePrayerLog((state) => state.log);
  const daytime = daytimeEnabled ? daytimeDuaCategory(schedule, now.getTime()) : null;
  const id = prayedRecently(log, now.getTime()) ? 'after-salah' : daytime;
  const category = id ? categoryById(id) : null;

  if (!duasEnabled || !category) return null;

  return <FeaturedCategoryCard category={category} compact />;
}
