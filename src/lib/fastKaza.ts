export const MAX_EARLIER_FASTS = 999;
export const DAYS_KEPT = 400;
export const RECENT_DAYS = 30;

const RAMADAN = 9;
const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export type FastKaza = {
  notFasted: string[];
  fasted: string[];
  madeUp: string[];
  earlier: number;
};

export type FastDayState = 'fasted' | 'notFasted' | 'madeUp' | 'upcoming';

export type FastAnswer = 'fasted' | 'notFasted' | null;

export type RamadanDay = { isoDate: string; day: number };

export type RamadanFastDay = RamadanDay & { state: FastDayState };

export const EMPTY_FAST_KAZA: FastKaza = {
  notFasted: [],
  fasted: [],
  madeUp: [],
  earlier: 0,
};

function clampEarlier(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_EARLIER_FASTS, Math.max(0, Math.trunc(value)));
}

function withDay(days: string[], isoDate: string): string[] {
  return days.includes(isoDate) ? days : [...days, isoDate].sort().slice(-DAYS_KEPT);
}

function withoutDay(days: string[], isoDate: string): string[] {
  return days.includes(isoDate) ? days.filter((day) => day !== isoDate) : days;
}

export function owedFasts(kaza: FastKaza): number {
  return Math.max(0, kaza.notFasted.length + kaza.earlier - kaza.madeUp.length);
}

export function madeUpDays(kaza: FastKaza): string[] {
  return kaza.notFasted.slice(0, kaza.madeUp.length);
}

function paidFromEarlier(kaza: FastKaza): number {
  return Math.max(0, kaza.madeUp.length - kaza.notFasted.length);
}

export function earlierLeft(kaza: FastKaza): number {
  return Math.max(0, kaza.earlier - paidFromEarlier(kaza));
}

export function stepEarlier(kaza: FastKaza, delta: number): FastKaza {
  const paid = paidFromEarlier(kaza);
  const next = clampEarlier(Math.max(paid, Math.max(kaza.earlier, paid) + delta));
  return next === kaza.earlier ? kaza : { ...kaza, earlier: next };
}

export function foldEarlierRamadans(kaza: FastKaza, firstRamadanDay: string): FastKaza {
  const older = kaza.notFasted.filter((day) => day < firstRamadanDay);
  if (older.length === 0) return kaza;
  return {
    ...kaza,
    notFasted: kaza.notFasted.filter((day) => day >= firstRamadanDay),
    earlier: clampEarlier(kaza.earlier + older.length),
  };
}

export function fastAnswer(kaza: FastKaza, isoDate: string): FastAnswer {
  if (kaza.notFasted.includes(isoDate)) return 'notFasted';
  if (kaza.fasted.includes(isoDate)) return 'fasted';
  return null;
}

export function setFastDay(kaza: FastKaza, isoDate: string, fasted: boolean): FastKaza {
  if (fastAnswer(kaza, isoDate) === (fasted ? 'fasted' : 'notFasted')) return kaza;
  return {
    ...kaza,
    notFasted: fasted ? withoutDay(kaza.notFasted, isoDate) : withDay(kaza.notFasted, isoDate),
    fasted: fasted ? withDay(kaza.fasted, isoDate) : withoutDay(kaza.fasted, isoDate),
  };
}

export function toggleFastDay(kaza: FastKaza, isoDate: string): FastKaza {
  return setFastDay(kaza, isoDate, kaza.notFasted.includes(isoDate));
}

export function hasMadeUpOn(kaza: FastKaza, isoDate: string): boolean {
  return kaza.madeUp.includes(isoDate);
}

export function recordMadeUp(kaza: FastKaza, isoDate: string): FastKaza {
  if (owedFasts(kaza) <= 0 || hasMadeUpOn(kaza, isoDate)) return kaza;
  return { ...kaza, madeUp: withDay(kaza.madeUp, isoDate) };
}

export function removeMadeUp(kaza: FastKaza, isoDate: string): FastKaza {
  if (!hasMadeUpOn(kaza, isoDate)) return kaza;
  return { ...kaza, madeUp: withoutDay(kaza.madeUp, isoDate) };
}

export function applyExemptDays(
  kaza: FastKaza,
  ramadanDays: string[],
  exemptSince: string | null,
  todayIso: string,
): FastKaza {
  if (exemptSince == null) return kaza;
  let next = kaza;
  for (const isoDate of ramadanDays) {
    if (isoDate < exemptSince || isoDate > todayIso) continue;
    if (fastAnswer(next, isoDate) != null) continue;
    next = setFastDay(next, isoDate, false);
  }
  return next;
}

export function ramadanFastDays(
  kaza: FastKaza,
  days: RamadanDay[],
  todayIso: string,
): RamadanFastDay[] {
  const madeUp = madeUpDays(kaza);
  return days.map((day) => ({
    ...day,
    state:
      day.isoDate > todayIso
        ? 'upcoming'
        : madeUp.includes(day.isoDate)
          ? 'madeUp'
          : kaza.notFasted.includes(day.isoDate)
            ? 'notFasted'
            : 'fasted',
  }));
}

export type FastingCard =
  | { kind: 'hidden' }
  | { kind: 'owed'; owed: number; canMakeUpToday: boolean; madeUpToday: boolean }
  | { kind: 'ramadan'; answer: FastAnswer; fasted: number; owed: number };

export function fastingCard(
  kaza: FastKaza,
  ramadan: { isRamadan: boolean; days: RamadanFastDay[] },
  todayIso: string,
): FastingCard {
  const owed = owedFasts(kaza);
  if (ramadan.isRamadan) {
    const answer = fastAnswer(kaza, todayIso);
    const earlier = ramadan.days.filter(
      (day) => day.isoDate < todayIso && day.state === 'fasted',
    ).length;
    return { kind: 'ramadan', answer, fasted: earlier + (answer === 'fasted' ? 1 : 0), owed };
  }
  const madeUpToday = hasMadeUpOn(kaza, todayIso);
  if (owed === 0 && !madeUpToday) return { kind: 'hidden' };
  return { kind: 'owed', owed, canMakeUpToday: owed > 0 && !madeUpToday, madeUpToday };
}

export function recentRamadanYear(hijri: { year: number; month: number }): number {
  return hijri.month >= RAMADAN ? hijri.year : hijri.year - 1;
}

export function shiftIsoDay(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS).toISOString().slice(0, 10);
}

export function recentDays(kaza: FastKaza, todayIso: string, count: number = RECENT_DAYS): string[] {
  return Array.from({ length: count }, (_, index) => shiftIsoDay(todayIso, -index)).filter(
    (isoDate) => !hasMadeUpOn(kaza, isoDate),
  );
}

const SLASH_DATE_LANGUAGES = ['en', 'ar', 'ur'];

export function dayAndMonth(isoDate: string, language: string): string {
  const [, month, day] = isoDate.split('-').map(Number);
  return SLASH_DATE_LANGUAGES.includes(language) ? `${day}/${month}` : `${day}.${month}`;
}

export function weekdayIndex(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

function isoDays(value: unknown): string[] {
  const days = Array.isArray(value)
    ? value.filter((day): day is string => typeof day === 'string' && ISO_DAY.test(day))
    : [];
  return [...new Set(days)].sort().slice(-DAYS_KEPT);
}

export function parseFastKaza(value: unknown): FastKaza {
  if (typeof value !== 'object' || value === null) return EMPTY_FAST_KAZA;
  const stored = value as Record<string, unknown>;
  const madeUp = isoDays(stored.madeUp);
  if ('notFasted' in stored || 'earlier' in stored) {
    const notFasted = isoDays(stored.notFasted);
    return {
      notFasted,
      fasted: isoDays(stored.fasted).filter((day) => !notFasted.includes(day)),
      madeUp,
      earlier: typeof stored.earlier === 'number' ? clampEarlier(stored.earlier) : 0,
    };
  }
  const notFasted = isoDays(stored.missedDays);
  const owed = typeof stored.owed === 'number' ? clampEarlier(stored.owed) : 0;
  return {
    notFasted,
    fasted: isoDays(stored.fastedDays).filter((day) => !notFasted.includes(day)),
    madeUp,
    earlier: clampEarlier(owed - notFasted.length + madeUp.length),
  };
}
