export type CityDays = Record<string, string>;

export const HOME_WINDOW_DAYS = 14;
const VISIT_DAYS_AHEAD = 1;

export function observeCity(days: CityDays, isoDate: string, iso: string): CityDays {
  if (days[isoDate] === iso) return days;
  const next = { ...days, [isoDate]: iso };
  const kept = Object.keys(next).sort().slice(-HOME_WINDOW_DAYS);
  return Object.fromEntries(kept.map((key) => [key, next[key]]));
}

export function homeCityIso(days: CityDays): string | null {
  const counts = new Map<string, number>();
  let home: string | null = null;
  let best = 0;
  for (const key of Object.keys(days).sort()) {
    const iso = days[key];
    const count = (counts.get(iso) ?? 0) + 1;
    counts.set(iso, count);
    if (count >= best) {
      best = count;
      home = iso;
    }
  }
  return home;
}

function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function visitCutoffIso(todayIso: string): string {
  return addDays(todayIso, VISIT_DAYS_AHEAD);
}

export function planVisitDays<T extends { isoDate: string }>(
  visitDays: T[],
  homeDays: T[],
  todayIso: string,
): { day: T; home: boolean }[] {
  const cutoff = visitCutoffIso(todayIso);
  const homeByDate = new Map(homeDays.map((day) => [day.isoDate, day]));
  return visitDays.map((day) => {
    const homeDay = day.isoDate > cutoff ? homeByDate.get(day.isoDate) : undefined;
    return homeDay ? { day: homeDay, home: true } : { day, home: false };
  });
}
