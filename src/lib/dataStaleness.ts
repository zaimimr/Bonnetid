import type { MosqueJamat, MosqueJummah } from '../api/types.ts';
import { upcomingOsloClockChanges } from './time.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

type JamatPeriod = Pick<
  MosqueJamat,
  'start_date' | 'updated_at' | 'fajr' | 'duhr' | 'asr' | 'maghrib' | 'isha'
> & { jummah?: unknown[] };

function instant(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

function endOfStartDay(startDate: string | null | undefined): number | null {
  const ms = instant(startDate);
  return ms == null ? null : ms + DAY_MS;
}

export function clockChangedSince(since: Date, now: Date): boolean {
  const next = upcomingOsloClockChanges(since, 1)[0];
  return next != null && next.at.getTime() <= now.getTime();
}

function staleSince(confirmed: (number | null)[], now: Date): boolean {
  const known = confirmed.filter((ms): ms is number => ms != null);
  if (known.length === 0) return false;
  return clockChangedSince(new Date(Math.max(...known)), now);
}

export function isJamatStale(jamat: JamatPeriod | null | undefined, now: Date): boolean {
  if (!jamat) return false;
  const hasFixedTime = [jamat.fajr, jamat.duhr, jamat.asr, jamat.maghrib, jamat.isha].some(Boolean);
  if (!hasFixedTime) return false;
  return staleSince([instant(jamat.updated_at), endOfStartDay(jamat.start_date)], now);
}

export function shownMosqueTimesStale(
  shown: { jamat: JamatPeriod | null | undefined; hasJamatTimes: boolean; jummah: Pick<MosqueJummah, 'updated_at'>[] },
  now: Date,
): { jamat: boolean; jummah: boolean } {
  return {
    jamat: shown.hasJamatTimes && isJamatStale(shown.jamat, now),
    jummah: isJummahStale(shown.jummah, shown.jamat, now),
  };
}

export function isJummahStale(
  jummah: Pick<MosqueJummah, 'updated_at'>[],
  jamat: JamatPeriod | null | undefined,
  now: Date,
): boolean {
  if (jummah.length === 0) return false;
  const periodStart = jamat?.jummah?.length ? endOfStartDay(jamat.start_date) : null;
  return staleSince([...jummah.map((entry) => instant(entry.updated_at)), periodStart], now);
}
