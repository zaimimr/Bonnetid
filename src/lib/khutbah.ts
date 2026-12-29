import type { Khutbah, KhutbahRef } from '../api/types.ts';
import { osloDateKey } from './time.ts';

export type KhutbahRow = {
  id: number | string;
  khutbah_date: string | null;
  title: string | null;
  summary: string | null;
  points: unknown;
  refs: unknown;
  speaker: string | null;
  language: string | null;
};

export const KHUTBAH_COLUMNS = 'id, khutbah_date, title, summary, points, refs, speaker, language';
export const KHUTBAH_LIMIT = 10;
export const KHUTBAH_FETCH_LIMIT = 40;

const FALLBACK_LANGUAGE = 'nb';
const RTL_LANGUAGES = ['ar', 'ur'];
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ZONED_PATTERN = /(Z|[+-]\d{2}(:?\d{2})?)$/i;
const OFFSET_PATTERN = /([+-]\d{2}):?(\d{2})?$/;

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function list(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toRef(value: unknown): KhutbahRef | null {
  if (typeof value !== 'object' || value === null) return null;
  const entry = value as Record<string, unknown>;
  const ref = text(entry.ref);
  const quote = text(entry.text);
  if (!ref && !quote) return null;
  const type = text(entry.type)?.toLowerCase();
  return {
    type: type === 'quran' || type === 'hadith' ? type : 'other',
    ref,
    text: quote,
  };
}

function isoInstant(raw: string): string {
  return raw
    .replace(' ', 'T')
    .replace(OFFSET_PATTERN, (_, hours: string, minutes?: string) => `${hours}:${minutes ?? '00'}`);
}

function day(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const zoned = raw.length > 10 && ZONED_PATTERN.test(raw);
  const date = zoned ? osloDateKey(new Date(isoInstant(raw))) : raw.slice(0, 10);
  return DAY_PATTERN.test(date) ? date : null;
}

export function toKhutbah(row: KhutbahRow): Khutbah | null {
  const date = day(row.khutbah_date);
  const title = text(row.title);
  if (!date || !title) return null;
  return {
    id: String(row.id),
    date,
    title,
    summary: text(row.summary),
    points: list(row.points)
      .map(text)
      .filter((point): point is string => point != null),
    refs: list(row.refs)
      .map(toRef)
      .filter((ref): ref is KhutbahRef => ref != null),
    speaker: text(row.speaker),
    language: text(row.language)?.toLowerCase() ?? FALLBACK_LANGUAGE,
  };
}

function languageRank(khutbah: Khutbah, language: string): number {
  if (khutbah.language === language) return 0;
  return khutbah.language === FALLBACK_LANGUAGE ? 1 : 2;
}

export function khutbahList(rows: KhutbahRow[], language: string): Khutbah[] {
  const byDate = new Map<string, Khutbah[]>();
  for (const row of rows) {
    const khutbah = toKhutbah(row);
    if (!khutbah) continue;
    const current = byDate.get(khutbah.date);
    const rank = languageRank(khutbah, language);
    const currentRank = current ? languageRank(current[0], language) : Infinity;
    if (rank < currentRank) byDate.set(khutbah.date, [khutbah]);
    else if (rank === currentRank) current?.push(khutbah);
  }
  return [...byDate.values()]
    .flat()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, KHUTBAH_LIMIT);
}

export function khutbahDirection(khutbah: Khutbah): 'ltr' | 'rtl' {
  return RTL_LANGUAGES.includes(khutbah.language) ? 'rtl' : 'ltr';
}

export function khutbahDate(khutbah: Khutbah): Date {
  const [year, month, day] = khutbah.date.split('-').map(Number);
  return new Date(year, month - 1, day);
}
