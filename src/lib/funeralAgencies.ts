import type { FuneralAgency } from '../api/types.ts';

export const FUNERAL_AGENCY_TABLE = 'funeral_agency';

export const FUNERAL_AGENCY_COLUMNS = 'id, name, city, phone, website, sort_order, published';

export type FuneralAgencyRow = {
  id: number | string;
  name: string | null;
  city: string | null;
  phone: string | null;
  website: string | null;
  sort_order: number | string | null;
  published: boolean | null;
};

function text(value: string | null | undefined): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed === '' ? null : trimmed;
}

export function websiteHref(value: string | null | undefined): string | null {
  const trimmed = text(value);
  if (!trimmed) return null;
  const url = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return /^https?:\/\/[a-z0-9æøå-]+(\.[a-z0-9æøå-]+)+(:\d+)?([/?#]\S*)?$/i.test(url) ? url : null;
}

export function websiteLabel(href: string): string {
  return href.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}

function order(row: FuneralAgencyRow): number {
  const value = row.sort_order == null || row.sort_order === '' ? Number.NaN : Number(row.sort_order);
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
}

export function toFuneralAgencies(rows: FuneralAgencyRow[]): FuneralAgency[] {
  return rows
    .filter((row) => row.published === true && text(row.name) !== null && Number.isFinite(Number(row.id)))
    .sort(
      (a, b) =>
        order(a) - order(b) || (text(a.name) ?? '').localeCompare(text(b.name) ?? '', 'nb'),
    )
    .map((row) => ({
      id: Number(row.id),
      name: text(row.name) ?? '',
      city: text(row.city),
      phone: text(row.phone),
      website: websiteHref(row.website),
    }));
}
