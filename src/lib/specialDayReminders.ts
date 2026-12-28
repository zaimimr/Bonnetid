import type { HijriDay } from '../api/types.ts';
import { parseHijriDate } from './hijri.ts';
import { t } from './i18n.ts';

export type SpecialDayDefinition = {
  month: number;
  day: number;
  title: string;
  night?: boolean;
};

export type SpecialDay = {
  isoDate: string;
  name: string;
  night: boolean;
};

export type EveningReminder = {
  isoDate: string;
};

export function specialDaysFrom(
  rows: HijriDay[],
  definitions: SpecialDayDefinition[],
  fromIso: string,
): SpecialDay[] {
  const byDate = new Map<string, SpecialDay>();

  for (const row of rows) {
    if (row.gregorian_date <= fromIso) continue;
    if (byDate.has(row.gregorian_date)) continue;
    const hijri = parseHijriDate(row.hijri_date);
    if (!hijri) continue;
    const definition = definitions.find(
      (candidate) => candidate.month === hijri.month && candidate.day === hijri.day,
    );
    if (!definition) continue;
    byDate.set(row.gregorian_date, {
      isoDate: row.gregorian_date,
      name: definition.title,
      night: definition.night === true,
    });
  }

  return [...byDate.values()].sort((a, b) => a.isoDate.localeCompare(b.isoDate));
}

export function specialDayTitle(day: SpecialDay): string {
  return day.night
    ? t('season.tonight', { title: day.name })
    : t('season.tomorrow', { name: day.name });
}

export function specialDayKey(isoDate: string): string {
  return `day|${isoDate}`;
}

export function preferSpecialDays<Other extends EveningReminder, Special extends EveningReminder>(
  others: Other[],
  special: Special[],
): (Other | Special)[] {
  const taken = new Set(special.map((reminder) => reminder.isoDate));
  return [...special, ...others.filter((reminder) => !taken.has(reminder.isoDate))];
}
