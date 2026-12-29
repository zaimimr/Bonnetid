import { displayClock, type ClockStyle } from './clock.ts';
import { t } from './i18n.ts';
import type { JamatTimes, NextPrayerResult, PrayerEntry } from './prayerSchedule.ts';

export type SharedPrayer = {
  entry: PrayerEntry;
  tomorrow: boolean;
  jamatTime: string | null;
  jumuah: boolean;
};

export type PrayerShareInput = {
  shared: SharedPrayer;
  place: string;
  mosqueName: string | null;
  clockStyle: ClockStyle;
  storeUrl: string;
};

function upcomingJamat(entry: PrayerEntry, time: string | undefined, now: Date): string | null {
  if (!time) return null;
  const [hours, minutes] = time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  const at = new Date(entry.date);
  at.setHours(hours, minutes, 0, 0);
  if (at.getTime() < entry.date.getTime()) at.setDate(at.getDate() + 1);
  return at.getTime() > now.getTime() ? time : null;
}

export function prayerToShare(
  nextPrayer: NextPrayerResult,
  todaySchedule: PrayerEntry[],
  jamatTimes: JamatTimes,
  now: Date,
  jumuahAt: string | null = null,
): SharedPrayer {
  const current =
    nextPrayer.current && todaySchedule.includes(nextPrayer.current) ? nextPrayer.current : null;
  const entry = current ?? nextPrayer.next;
  const tomorrow = entry === nextPrayer.next && nextPrayer.isTomorrow;
  const isToday = !tomorrow && todaySchedule.includes(entry);
  const jamatTime = isToday ? upcomingJamat(entry, jamatTimes[entry.name], now) : null;
  return {
    entry,
    tomorrow,
    jamatTime,
    jumuah: entry.name === 'duhr' && jamatTime != null && jamatTime === jumuahAt,
  };
}

export function buildPrayerShareText({
  shared,
  place,
  mosqueName,
  clockStyle,
  storeUrl,
}: PrayerShareInput): string {
  const { entry, tomorrow, jamatTime, jumuah } = shared;
  const lines = [
    t(tomorrow ? 'prayer.share.prayerTomorrow' : 'prayer.share.prayer', {
      prayer: entry.label,
      time: displayClock(entry.time, clockStyle),
      place,
    }),
  ];
  if (jamatTime && mosqueName) {
    lines.push(
      t(jumuah ? 'prayer.share.jumuah' : 'prayer.share.jamaat', {
        mosque: mosqueName,
        time: displayClock(jamatTime, clockStyle),
      }),
    );
  }
  lines.push(storeUrl);
  return lines.join('\n');
}
