export const MAX_OWED_FASTS = 999;
export const MISSED_DAYS_KEPT = 60;
export const MADE_UP_KEPT = 60;

export type FastKaza = {
  owed: number;
  missedDays: string[];
  fastedDays: string[];
  years: Record<string, number>;
  madeUp: string[];
};

export type FastDayState = 'fasted' | 'missed' | 'upcoming';

export type RamadanDay = { isoDate: string; day: number };

export type RamadanFastDay = RamadanDay & { state: FastDayState };

export type OwedBreakdown = {
  years: { year: number; count: number }[];
  earlier: number;
};

export const EMPTY_FAST_KAZA: FastKaza = {
  owed: 0,
  missedDays: [],
  fastedDays: [],
  years: {},
  madeUp: [],
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function clampOwed(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_OWED_FASTS, Math.max(0, Math.trunc(value)));
}

function yearsFor(days: string[], years: Record<string, number>): Record<string, number> {
  const kept: Record<string, number> = {};
  for (const day of days) {
    if (years[day] != null) kept[day] = years[day];
  }
  return kept;
}

export function isMissedDay(kaza: FastKaza, isoDate: string): boolean {
  return kaza.missedDays.includes(isoDate);
}

export function setOwed(kaza: FastKaza, owed: number): FastKaza {
  const next = clampOwed(owed);
  return next === kaza.owed ? kaza : { ...kaza, owed: next };
}

export function markMissedDay(kaza: FastKaza, isoDate: string, hijriYear?: number | null): FastKaza {
  if (isMissedDay(kaza, isoDate)) return kaza;
  const missedDays = [...kaza.missedDays, isoDate].sort().slice(-MISSED_DAYS_KEPT);
  return {
    ...kaza,
    owed: clampOwed(kaza.owed + 1),
    missedDays,
    fastedDays: kaza.fastedDays.filter((day) => day !== isoDate),
    years: yearsFor(missedDays, hijriYear == null ? kaza.years : { ...kaza.years, [isoDate]: hijriYear }),
  };
}

export function unmarkMissedDay(kaza: FastKaza, isoDate: string): FastKaza {
  if (!isMissedDay(kaza, isoDate)) return kaza;
  const missedDays = kaza.missedDays.filter((day) => day !== isoDate);
  return {
    ...kaza,
    owed: clampOwed(kaza.owed - 1),
    missedDays,
    fastedDays: [...kaza.fastedDays, isoDate].sort().slice(-MISSED_DAYS_KEPT),
    years: yearsFor(missedDays, kaza.years),
  };
}

export function toggleFastDay(kaza: FastKaza, isoDate: string, hijriYear: number | null): FastKaza {
  return isMissedDay(kaza, isoDate)
    ? unmarkMissedDay(kaza, isoDate)
    : markMissedDay(kaza, isoDate, hijriYear);
}

export function applyExemptDays(
  kaza: FastKaza,
  ramadanDays: string[],
  hijriYear: number | null,
  exemptSince: string | null,
  todayIso: string,
): FastKaza {
  if (exemptSince == null) return kaza;
  let next = kaza;
  for (const isoDate of ramadanDays) {
    if (isoDate < exemptSince || isoDate > todayIso) continue;
    if (next.fastedDays.includes(isoDate)) continue;
    next = markMissedDay(next, isoDate, hijriYear);
  }
  return next;
}

export function ramadanFastDays(
  kaza: FastKaza,
  days: RamadanDay[],
  todayIso: string,
): RamadanFastDay[] {
  return days.map((day) => ({
    ...day,
    state:
      day.isoDate > todayIso ? 'upcoming' : isMissedDay(kaza, day.isoDate) ? 'missed' : 'fasted',
  }));
}

export function hasMadeUpOn(kaza: FastKaza, isoDate: string): boolean {
  return kaza.madeUp.includes(isoDate);
}

export function recordMadeUp(kaza: FastKaza, isoDate: string): FastKaza {
  if (kaza.owed <= 0 || hasMadeUpOn(kaza, isoDate)) return kaza;
  return {
    ...kaza,
    owed: kaza.owed - 1,
    madeUp: [...kaza.madeUp, isoDate].sort().slice(-MADE_UP_KEPT),
  };
}

export function undoMadeUp(kaza: FastKaza, isoDate: string): FastKaza {
  if (!hasMadeUpOn(kaza, isoDate)) return kaza;
  return {
    ...kaza,
    owed: clampOwed(kaza.owed + 1),
    madeUp: kaza.madeUp.filter((day) => day !== isoDate),
  };
}

export function owedBreakdown(kaza: FastKaza): OwedBreakdown {
  const counts = new Map<number, number>();
  for (const day of kaza.missedDays) {
    const year = kaza.years[day];
    if (year != null) counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  let left = kaza.owed;
  const years: OwedBreakdown['years'] = [];
  for (const [year, missed] of [...counts].sort((a, b) => b[0] - a[0])) {
    const count = Math.min(missed, left);
    left -= count;
    if (count > 0) years.push({ year, count });
  }
  return { years, earlier: left };
}

function isoDays(value: unknown, kept: number): string[] {
  const days = Array.isArray(value)
    ? value.filter((day): day is string => typeof day === 'string' && ISO_DAY.test(day))
    : [];
  return [...new Set(days)].sort().slice(-kept);
}

export function parseFastKaza(value: unknown): FastKaza {
  if (typeof value !== 'object' || value === null) return EMPTY_FAST_KAZA;
  const { owed, missedDays, fastedDays, years, madeUp } = value as Record<string, unknown>;
  const missed = isoDays(missedDays, MISSED_DAYS_KEPT);
  const knownYears: Record<string, number> = {};
  if (typeof years === 'object' && years !== null) {
    for (const [day, year] of Object.entries(years)) {
      if (typeof year === 'number' && Number.isInteger(year)) knownYears[day] = year;
    }
  }
  return {
    owed: typeof owed === 'number' ? clampOwed(owed) : 0,
    missedDays: missed,
    fastedDays: isoDays(fastedDays, MISSED_DAYS_KEPT).filter((day) => !missed.includes(day)),
    years: yearsFor(missed, knownYears),
    madeUp: isoDays(madeUp, MADE_UP_KEPT),
  };
}
