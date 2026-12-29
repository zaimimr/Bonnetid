export const SUNNAH_KINDS = ['fajrSunnah', 'duha', 'witr', 'tahajjud'] as const;

export type SunnahKind = (typeof SUNNAH_KINDS)[number];

export type SunnahLog = Record<string, SunnahKind[]>;

export const SUNNAH_LOG_RETENTION_DAYS = 60;

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isSunnahKind(value: unknown): value is SunnahKind {
  return SUNNAH_KINDS.includes(value as SunnahKind);
}

function inOrder(kinds: SunnahKind[]): SunnahKind[] {
  return SUNNAH_KINDS.filter((kind) => kinds.includes(kind));
}

export function sunnahMarked(log: SunnahLog, isoDate: string, kind: SunnahKind): boolean {
  return log[isoDate]?.includes(kind) ?? false;
}

export function toggleSunnah(log: SunnahLog, isoDate: string, kind: SunnahKind): SunnahLog {
  if (!ISO_DATE.test(isoDate)) return log;
  const current = log[isoDate] ?? [];
  const next = current.includes(kind)
    ? current.filter((marked) => marked !== kind)
    : inOrder([...current, kind]);
  const { [isoDate]: _removed, ...rest } = log;
  return next.length === 0 ? rest : { ...rest, [isoDate]: next };
}

export function parseSunnahLog(value: unknown): SunnahLog {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const log: SunnahLog = {};
  for (const [isoDate, kinds] of Object.entries(value)) {
    if (!ISO_DATE.test(isoDate) || !Array.isArray(kinds)) continue;
    const valid = inOrder(kinds.filter(isSunnahKind));
    if (valid.length > 0) log[isoDate] = valid;
  }
  return log;
}

export function pruneSunnahLog(
  log: SunnahLog,
  now: Date,
  retentionDays = SUNNAH_LOG_RETENTION_DAYS,
): SunnahLog {
  const cutoff = now.getTime() - retentionDays * DAY_MS;
  const kept: SunnahLog = {};
  for (const [isoDate, kinds] of Object.entries(log)) {
    const day = new Date(`${isoDate}T12:00:00`).getTime();
    if (Number.isNaN(day) || day < cutoff) continue;
    kept[isoDate] = kinds;
  }
  return kept;
}
