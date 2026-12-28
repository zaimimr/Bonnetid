const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const QUIET_BEFORE_MS = 45 * MINUTE;
export const QUIET_AFTER_MS = 15 * MINUTE;
export const FULL_REFRESH_MIN_INTERVAL_MS = 30_000;

const CHECK_MIN_MS = 3 * HOUR;
const CHECK_SPREAD_MS = 3 * HOUR;
const DEFER_MIN_MS = MINUTE;
const DEFER_SPREAD_MS = 14 * MINUTE;

export function quietWindowEnd(nowMs: number, adhanTimes: number[]): number | null {
  let end: number | null = null;
  let cursor = nowMs;
  let extended = true;
  while (extended) {
    extended = false;
    for (const adhan of adhanTimes) {
      const windowEnd = adhan + QUIET_AFTER_MS;
      if (cursor >= adhan - QUIET_BEFORE_MS && cursor < windowEnd) {
        end = windowEnd;
        cursor = windowEnd;
        extended = true;
      }
    }
  }
  return end;
}

export function nextCheckAt(nowMs: number, random: number): number {
  return nowMs + CHECK_MIN_MS + random * CHECK_SPREAD_MS;
}

export function firstCheckAt(nowMs: number, random: number): number {
  return nowMs + random * (CHECK_MIN_MS + CHECK_SPREAD_MS);
}

export function deferredCheckAt(quietEndMs: number, random: number): number {
  return quietEndMs + DEFER_MIN_MS + random * DEFER_SPREAD_MS;
}

export function latestUpdatedAt(rows: { updated_at?: string | null }[] | undefined): string | null {
  let latest: string | null = null;
  let latestMs = -Infinity;
  for (const row of rows ?? []) {
    if (!row.updated_at) continue;
    const ms = Date.parse(row.updated_at);
    if (Number.isNaN(ms) || ms <= latestMs) continue;
    latestMs = ms;
    latest = row.updated_at;
  }
  return latest;
}

export function checkOverdue(nowMs: number, checkedAtMs: number): boolean {
  return nowMs - checkedAtMs > CHECK_MIN_MS + CHECK_SPREAD_MS;
}

export function fullRefreshAllowed(nowMs: number, lastMs: number): boolean {
  return nowMs - lastMs >= FULL_REFRESH_MIN_INTERVAL_MS;
}
