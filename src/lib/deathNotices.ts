import type { DeathNotice } from '../api/types.ts';
import { osloOffsetMinutes } from './time.ts';

export const DEATH_NOTICE_TABLE = 'death_announcement';

export const DEATH_NOTICE_COLUMNS =
  'id, mosque_id, location_iso, deceased_name, age, janazah_at, janazah_place, burial_place, contact_name, contact_phone, message, consent_confirmed, published, expires_at';

export type DeathNoticeRow = {
  id: number | string;
  mosque_id: string | null;
  location_iso: string | null;
  deceased_name: string | null;
  age: number | string | null;
  janazah_at: string | null;
  janazah_place: string | null;
  burial_place: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  message: string | null;
  consent_confirmed: boolean | null;
  published: boolean | null;
  expires_at: string | null;
};

const MINUTE_MS = 60_000;
const MAX_AGE = 130;
const MIN_PHONE_DIGITS = 5;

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
    name,
    age: wholeAge(row.age),
    janazah_at: instant(row.janazah_at),
    janazah_place: text(row.janazah_place),
    burial_place: text(row.burial_place),
    contact_name: text(row.contact_name),
    contact_phone: text(row.contact_phone),
    message: text(row.message),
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

export function deathNoticesInCity(notices: DeathNotice[], locationIso: string | null): DeathNotice[] {
  if (!locationIso) return notices;
  return notices.filter((notice) => notice.location_iso === locationIso);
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
  return notices.some((notice) => notice.janazah_place === null && notice.mosque_id !== null);
}

export function janazahPlace(notice: DeathNotice, mosques: NamedMosque[] | undefined): string | null {
  if (notice.janazah_place) return notice.janazah_place;
  if (!notice.mosque_id) return null;
  return mosques?.find((mosque) => mosque.org_nr === notice.mosque_id)?.name || null;
}
