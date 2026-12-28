import { localClockNear } from './time.ts';

const MINUTE_MS = 60_000;
const LINE_OCTETS = 75;
const EVENT_MINUTES = 15;
const PRODUCT_ID = '-//Bonnetid//Prayer times//NO';
const UID_DOMAIN = 'bonnetid.no';

export const CALENDAR_DAYS = 30;

export type CalendarPrayer = {
  name: string;
  label: string;
  jamatLabel?: string;
  adhanLabel?: string;
  at: Date;
  jamat?: string | null;
};

export type CalendarDay = {
  isoDate: string;
  prayers: CalendarPrayer[];
};

export type CalendarEvent = {
  key: string;
  summary: string;
  start: Date;
};

export type CalendarKind = 'jamat' | 'adhan';

export type CalendarFileInput = {
  name: string;
  scope: string;
  place?: string | null;
  events: CalendarEvent[];
  generatedAt: Date;
};

export type CalendarMonth = { year: number; month: number };

export function calendarDates(start: Date, days: number = CALENDAR_DAYS): Date[] {
  return Array.from(
    { length: days },
    (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index, 12),
  );
}

export function calendarMonths(start: Date, days: number = CALENDAR_DAYS): CalendarMonth[] {
  const months: CalendarMonth[] = [];
  for (const date of calendarDates(start, days)) {
    const last = months[months.length - 1];
    if (last?.year === date.getFullYear() && last.month === date.getMonth() + 1) continue;
    months.push({ year: date.getFullYear(), month: date.getMonth() + 1 });
  }
  return months;
}

function valid(instant: Date): boolean {
  return !Number.isNaN(instant.getTime());
}

function adhanEvents(days: CalendarDay[]): CalendarEvent[] {
  return days.flatMap((day) =>
    day.prayers
      .filter((prayer) => valid(prayer.at))
      .map((prayer) => ({
        key: `${day.isoDate}-${prayer.name}`,
        summary: prayer.label,
        start: prayer.at,
      })),
  );
}

function jamatStart(prayer: CalendarPrayer): Date | null {
  if (!prayer.jamat || !valid(prayer.at)) return null;
  const start = localClockNear(prayer.at, prayer.jamat);
  return valid(start) ? start : null;
}

export function calendarEvents(days: CalendarDay[]): { kind: CalendarKind; events: CalendarEvent[] } {
  const anyJamat = days.some((day) => day.prayers.some((prayer) => jamatStart(prayer) != null));
  if (!anyJamat) return { kind: 'adhan', events: adhanEvents(days) };

  const events = days.flatMap((day) =>
    day.prayers.flatMap((prayer): CalendarEvent[] => {
      const key = `${day.isoDate}-${prayer.name}`;
      const start = jamatStart(prayer);
      if (start) return [{ key, summary: prayer.jamatLabel ?? prayer.label, start }];
      if (!valid(prayer.at)) return [];
      return [{ key, summary: prayer.adhanLabel ?? prayer.label, start: prayer.at }];
    }),
  );
  return { kind: 'jamat', events };
}

function utcStamp(instant: Date): string {
  return `${instant.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function octets(character: string): number {
  const code = character.codePointAt(0) ?? 0;
  if (code < 0x80) return 1;
  if (code < 0x800) return 2;
  return code < 0x10000 ? 3 : 4;
}

function fold(line: string): string {
  const parts: string[] = [];
  let current = '';
  let used = 0;
  for (const character of line) {
    const size = octets(character);
    if (used + size > LINE_OCTETS) {
      parts.push(current);
      current = ' ';
      used = 1;
    }
    current += character;
    used += size;
  }
  parts.push(current);
  return parts.join('\r\n');
}

function uidPart(value: string): string {
  return value.replace(/[^A-Za-z0-9-]/g, '');
}

export function buildCalendarFile(input: CalendarFileInput): string {
  const stamp = utcStamp(input.generatedAt);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODUCT_ID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(input.name)}`,
  ];

  for (const event of input.events) {
    if (!valid(event.start)) continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uidPart(event.key)}-${uidPart(input.scope)}@${UID_DOMAIN}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${utcStamp(event.start)}`,
      `DTEND:${utcStamp(new Date(event.start.getTime() + EVENT_MINUTES * MINUTE_MS))}`,
      `SUMMARY:${escapeText(event.summary)}`,
    );
    if (input.place) lines.push(`LOCATION:${escapeText(input.place)}`);
    lines.push('TRANSP:TRANSPARENT', 'END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export function calendarFileName(name: string): string {
  const base = name
    .replace(/[æÆ]/g, 'ae')
    .replace(/[øØ]/g, 'o')
    .replace(/[åÅ]/g, 'a')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${base || 'bonnetid'}.ics`;
}
