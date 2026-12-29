import type { DeathNotice } from '../api/types.ts';
import { daysBetweenIso, osloDateKey, osloOffsetMinutes } from './time.ts';

export const DEATH_NOTICE_TABLE = 'death_announcement';

export const DEATH_NOTICE_COLUMNS =
  'id, mosque_id, location_iso, city, deceased_name, birth_year, death_year, age, janazah_at, janazah_place, burial_place, contact_name, contact_phone, message, source_name, consent_confirmed, published, expires_at';

export type DeathNoticeRow = {
  id: number | string;
  mosque_id: string | null;
  location_iso: string | null;
  city: string | null;
  deceased_name: string | null;
  birth_year: number | string | null;
  death_year: number | string | null;
  age: number | string | null;
  janazah_at: string | null;
  janazah_place: string | null;
  burial_place: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  message: string | null;
  source_name: string | null;
  consent_confirmed: boolean | null;
  published: boolean | null;
  expires_at: string | null;
};

const MINUTE_MS = 60_000;
const MAX_AGE = 130;
const MIN_PHONE_DIGITS = 5;
const MIN_YEAR = 1850;
const MAX_YEAR = 2200;

function text(value: string | null | undefined): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed === '' ? null : trimmed;
}

function instant(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function wholeAge(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const age = Number(value);
  return Number.isInteger(age) && age >= 0 && age <= MAX_AGE ? age : null;
}

function wholeYear(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const year = Number(value);
  return Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR ? year : null;
}

export function toDeathNotice(row: DeathNoticeRow): DeathNotice | null {
  const id = Number(row.id);
  const name = text(row.deceased_name);
  const expiresAt = instant(row.expires_at);
  if (!Number.isFinite(id) || !name || !expiresAt) return null;
  if (row.published !== true || row.consent_confirmed !== true) return null;

  return {
    id,
    mosque_id: text(row.mosque_id),
    location_iso: text(row.location_iso),
    city: text(row.city),
    name,
    birth_year: wholeYear(row.birth_year),
    death_year: wholeYear(row.death_year),
    age: wholeAge(row.age),
    janazah_at: instant(row.janazah_at),
    janazah_place: text(row.janazah_place),
    burial_place: text(row.burial_place),
    contact_name: text(row.contact_name),
    contact_phone: text(row.contact_phone),
    message: text(row.message),
    source: text(row.source_name),
    expires_at: expiresAt,
  };
}

export function toDeathNotices(rows: DeathNoticeRow[]): DeathNotice[] {
  return rows.map(toDeathNotice).filter((notice) => notice !== null);
}

export function visibleDeathNotices(notices: DeathNotice[], now: Date): DeathNotice[] {
  const time = now.getTime();
  return notices
    .filter((notice) => Date.parse(notice.expires_at) > time)
    .sort((a, b) => b.id - a.id);
}

export function lifeYears(notice: DeathNotice): string | null {
  const { birth_year: born, death_year: died } = notice;
  if (born == null || died == null || born > died) return null;
  return `${born}\u2013${died}`;
}

export function janazahDayOffset(janazahAt: string | null, now: Date): number | null {
  if (!janazahAt) return null;
  return daysBetweenIso(osloDateKey(now), osloDateKey(new Date(janazahAt)));
}

export type DeathNoticeSections = { upcoming: DeathNotice[]; recent: DeathNotice[] };

export function splitDeathNotices(notices: DeathNotice[], now: Date): DeathNoticeSections {
  const upcoming: DeathNotice[] = [];
  const recent: DeathNotice[] = [];
  for (const notice of visibleDeathNotices(notices, now)) {
    const offset = janazahDayOffset(notice.janazah_at, now);
    (offset != null && offset < 0 ? recent : upcoming).push(notice);
  }
  const at = (notice: DeathNotice) =>
    notice.janazah_at ? Date.parse(notice.janazah_at) : Number.POSITIVE_INFINITY;
  upcoming.sort((a, b) => at(a) - at(b) || b.id - a.id);
  recent.sort((a, b) => at(b) - at(a) || b.id - a.id);
  return { upcoming, recent };
}

export type DeathNoticeFilter = { city: string | null; source: string | null };

function distinct(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((value) => typeof value === 'string'))].sort((a, b) => a.localeCompare(b, 'nb'));
}

export function noticeCities(notices: DeathNotice[]): string[] {
  return distinct(notices.map((notice) => notice.city));
}

export function noticeSources(notices: DeathNotice[]): string[] {
  return distinct(notices.map((notice) => notice.source));
}

export function filterDeathNotices(notices: DeathNotice[], filter: DeathNoticeFilter): DeathNotice[] {
  return notices.filter(
    (notice) =>
      (filter.city === null || notice.city === filter.city) &&
      (filter.source === null || notice.source === filter.source),
  );
}

export function activeFilterValue(selected: string | null, available: string[]): string | null {
  return selected !== null && available.includes(selected) ? selected : null;
}

export function deathNoticeShareText(lines: (string | null | undefined)[]): string {
  return lines
    .map((line) => line?.trim())
    .filter((line) => line)
    .join('\n');
}

export type JanazahWhen = { year: number; monthIndex: number; day: number; time: string };

export function janazahWhen(janazahAt: string | null): JanazahWhen | null {
  if (!janazahAt) return null;
  const at = new Date(janazahAt);
  if (Number.isNaN(at.getTime())) return null;
  const oslo = new Date(at.getTime() + osloOffsetMinutes(at) * MINUTE_MS);
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    year: oslo.getUTCFullYear(),
    monthIndex: oslo.getUTCMonth(),
    day: oslo.getUTCDate(),
    time: `${pad(oslo.getUTCHours())}:${pad(oslo.getUTCMinutes())}`,
  };
}

export function phoneHref(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < MIN_PHONE_DIGITS) return null;
  return `tel:${phone.trim().startsWith('+') ? '+' : ''}${digits}`;
}

const LEFT_TO_RIGHT_ISOLATE = '\u2066';
const POP_ISOLATE = '\u2069';

export function phoneLabel(phone: string): string {
  return `${LEFT_TO_RIGHT_ISOLATE}${phone}${POP_ISOLATE}`;
}

export type NamedMosque = { org_nr: string; name: string };

export function needsMosqueNames(notices: DeathNotice[]): boolean {
  return notices.some((notice) => notice.mosque_id !== null);
}

export function mosqueName(notice: DeathNotice, mosques: NamedMosque[] | undefined): string | null {
  if (!notice.mosque_id) return null;
  return mosques?.find((mosque) => mosque.org_nr === notice.mosque_id)?.name || null;
}

export function janazahPlace(notice: DeathNotice, mosques: NamedMosque[] | undefined): string | null {
  return notice.janazah_place ?? mosqueName(notice, mosques);
}

export function janazahMosque(notice: DeathNotice, mosques: NamedMosque[] | undefined): string | null {
  return notice.janazah_place ? mosqueName(notice, mosques) : null;
}
