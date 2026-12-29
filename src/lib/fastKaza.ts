export const MAX_OWED_FASTS = 999;
export const MISSED_DAYS_KEPT = 60;

export type FastKaza = {
  owed: number;
  missedDays: string[];
};

export const EMPTY_FAST_KAZA: FastKaza = { owed: 0, missedDays: [] };

function clampOwed(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_OWED_FASTS, Math.max(0, Math.trunc(value)));
}

export function isMissedDay(kaza: FastKaza, isoDate: string): boolean {
  return kaza.missedDays.includes(isoDate);
}

export function adjustOwed(kaza: FastKaza, delta: number): FastKaza {
  const owed = clampOwed(kaza.owed + delta);
  return owed === kaza.owed ? kaza : { ...kaza, owed };
}

export function madeUpOne(kaza: FastKaza): FastKaza {
  return adjustOwed(kaza, -1);
}

export function markMissedDay(kaza: FastKaza, isoDate: string): FastKaza {
  if (isMissedDay(kaza, isoDate)) return kaza;
  return {
    owed: clampOwed(kaza.owed + 1),
    missedDays: [...kaza.missedDays, isoDate].sort().slice(-MISSED_DAYS_KEPT),
  };
}

export function unmarkMissedDay(kaza: FastKaza, isoDate: string): FastKaza {
  if (!isMissedDay(kaza, isoDate)) return kaza;
  return {
    owed: clampOwed(kaza.owed - 1),
    missedDays: kaza.missedDays.filter((day) => day !== isoDate),
  };
}

export function parseFastKaza(value: unknown): FastKaza {
  if (typeof value !== 'object' || value === null) return EMPTY_FAST_KAZA;
  const { owed, missedDays } = value as { owed?: unknown; missedDays?: unknown };
  const days = Array.isArray(missedDays)
    ? missedDays.filter((day): day is string => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day))
    : [];
  return {
    owed: typeof owed === 'number' ? clampOwed(owed) : 0,
    missedDays: [...new Set(days)].sort().slice(-MISSED_DAYS_KEPT),
  };
}
