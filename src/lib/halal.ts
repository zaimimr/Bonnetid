import type { HalalPlace, HalalPlaceKind, HalalProduct } from '@/api/types';
import { distanceKm } from './geo.ts';

export const HALAL_PLACE_COLUMNS =
  'id, name, kind, address, post_no, lat, lon, scope, certified_from, certified_to';

export const HALAL_PRODUCT_COLUMNS = 'id, ean, name, brand, certified_from, certified_to';

export const HALAL_PLACE_KINDS: readonly HalalPlaceKind[] = [
  'restaurant',
  'butcher',
  'shop',
  'bakery',
  'producer',
];

export type HalalPlaceRow = {
  id: number | string | null;
  name: string | null;
  kind: string | null;
  address: string | null;
  post_no: string | number | null;
  lat: number | string | null;
  lon: number | string | null;
  scope: string | null;
  certified_from: string | null;
  certified_to: string | null;
};

export type HalalProductRow = {
  id: number | string | null;
  ean: string | number | null;
  name: string | null;
  brand: string | null;
  certified_from: string | null;
  certified_to: string | null;
};

export type HalalCoords = { lat: number; lon: number };

export type HalalPlaceWithDistance = { place: HalalPlace; distance: number | null };

function text(value: string | number | null | undefined): string | null {
  const trimmed = value == null ? '' : String(value).trim();
  return trimmed ? trimmed : null;
}

function isoDate(value: string | null | undefined): string | null {
  const match = value?.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

function coordinate(value: number | string | null | undefined, limit: number): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && Math.abs(parsed) <= limit ? parsed : null;
}

export function toHalalPlace(row: HalalPlaceRow): HalalPlace | null {
  const id = text(row.id);
  const name = text(row.name);
  if (!id || !name) return null;
  const kind = text(row.kind)?.toLowerCase() as HalalPlaceKind | undefined;
  const lat = coordinate(row.lat, 90);
  const lon = coordinate(row.lon, 180);
  const located = lat != null && lon != null && !(lat === 0 && lon === 0);
  return {
    id,
    name,
    kind: kind && HALAL_PLACE_KINDS.includes(kind) ? kind : null,
    address: text(row.address),
    post_no: text(row.post_no),
    lat: located ? lat : null,
    lon: located ? lon : null,
    scope: text(row.scope),
    certified_from: isoDate(row.certified_from),
    certified_to: isoDate(row.certified_to),
  };
}

export function toHalalProduct(row: HalalProductRow): HalalProduct | null {
  const id = text(row.id);
  const name = text(row.name);
  if (!id || !name) return null;
  return {
    id,
    ean: text(row.ean),
    name,
    brand: text(row.brand),
    certified_from: isoDate(row.certified_from),
    certified_to: isoDate(row.certified_to),
  };
}

export function toHalalPlaces(rows: readonly HalalPlaceRow[] | null | undefined): HalalPlace[] {
  return (rows ?? []).map(toHalalPlace).filter((place) => place != null);
}

export function toHalalProducts(
  rows: readonly HalalProductRow[] | null | undefined,
): HalalProduct[] {
  return (rows ?? []).map(toHalalProduct).filter((product) => product != null);
}

export function certificateValid(
  item: { certified_from: string | null; certified_to: string | null },
  todayIso: string,
): boolean {
  if (item.certified_from && item.certified_from > todayIso) return false;
  if (item.certified_to && item.certified_to < todayIso) return false;
  return true;
}

function matches(query: string, fields: (string | null)[]): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fields.filter(Boolean).join(' ').toLowerCase();
  return words.every((word) => haystack.includes(word));
}

export function visibleHalalPlaces(
  places: readonly HalalPlace[],
  options: {
    query: string;
    todayIso: string;
    coords: HalalCoords | null;
    kindLabel?: (kind: HalalPlaceKind) => string;
  },
): HalalPlaceWithDistance[] {
  const { query, todayIso, coords, kindLabel } = options;
  return places
    .filter((place) => certificateValid(place, todayIso))
    .filter((place) =>
      matches(query, [
        place.name,
        place.address,
        place.post_no,
        place.scope,
        place.kind && kindLabel ? kindLabel(place.kind) : null,
      ]),
    )
    .map((place) => ({
      place,
      distance:
        coords && place.lat != null && place.lon != null
          ? distanceKm(coords.lat, coords.lon, place.lat, place.lon)
          : null,
    }))
    .sort(
      (a, b) =>
        (a.distance ?? Infinity) - (b.distance ?? Infinity) ||
        a.place.name.localeCompare(b.place.name, 'nb'),
    );
}

export function visibleHalalProducts(
  products: readonly HalalProduct[],
  options: { query: string; todayIso: string },
): HalalProduct[] {
  return products
    .filter((product) => certificateValid(product, options.todayIso))
    .filter((product) => matches(options.query, [product.name, product.brand, product.ean]))
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'nb') || (a.brand ?? '').localeCompare(b.brand ?? '', 'nb'),
    );
}

export function halalAddressLine(place: Pick<HalalPlace, 'address' | 'post_no'>): string | null {
  const line = [place.address, place.post_no].filter(Boolean).join(', ');
  return line ? line : null;
}

export function formatCertificateDate(iso: string | null): string | null {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : null;
}

export function halalMapsUrl(
  place: Pick<HalalPlace, 'name' | 'address' | 'post_no' | 'lat' | 'lon'>,
  platform: string,
): string | null {
  const label = encodeURIComponent(place.name);
  if (place.lat != null && place.lon != null) {
    const coords = `${place.lat},${place.lon}`;
    return platform === 'ios' ? `maps:?daddr=${coords}&q=${label}` : `geo:0,0?q=${coords}(${label})`;
  }
  const address = halalAddressLine(place);
  if (!address) return null;
  const search = encodeURIComponent(`${place.name}, ${address}`);
  return platform === 'ios' ? `maps:?q=${search}` : `geo:0,0?q=${search}`;
}

export function halalStaleTime(data: readonly unknown[] | null | undefined): number {
  const hour = 60 * 60 * 1000;
  if (data == null) return hour / 12;
  return data.length > 0 ? 7 * 24 * hour : hour;
}
