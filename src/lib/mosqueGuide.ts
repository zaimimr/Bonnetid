import type { MosqueGuideKind, MosqueGuidePhoto } from '../api/types.ts';

export const GUIDE_KINDS: readonly MosqueGuideKind[] = [
  'entrance',
  'entrance_women',
  'wudu',
  'wudu_women',
  'prayer_hall',
  'prayer_hall_women',
  'parking',
  'accessibility',
  'other',
];

export const GUIDE_FRESH_MS = 30 * 24 * 60 * 60 * 1000;

const DEFAULT_ASPECT = 4 / 3;
const MIN_ASPECT = 0.5;
const MAX_ASPECT = 2;

export type MosqueGuideRow = {
  id: number | string | null;
  kind: string | null;
  image_url: string | null;
  image_width: number | null;
  image_height: number | null;
  caption: string | null;
  sort_order: number | null;
};

function toKind(value: string | null): MosqueGuideKind {
  const kind = value?.trim().toLowerCase() as MosqueGuideKind;
  return GUIDE_KINDS.includes(kind) ? kind : 'other';
}

function toImageUrl(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed && /^https?:\/\/\S+$/i.test(trimmed) ? trimmed : null;
}

function toAspect(width: number | null, height: number | null): number {
  if (!width || !height || width <= 0 || height <= 0) return DEFAULT_ASPECT;
  const aspect = width / height;
  if (!Number.isFinite(aspect)) return DEFAULT_ASPECT;
  return Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect));
}

function sortValue(order: number | null): number {
  return typeof order === 'number' && Number.isFinite(order) ? order : Number.MAX_SAFE_INTEGER;
}

export function toMosqueGuide(rows: MosqueGuideRow[] | null | undefined): MosqueGuidePhoto[] {
  return (rows ?? [])
    .map((row, index) => ({ row, index, image_url: toImageUrl(row.image_url), kind: toKind(row.kind) }))
    .filter((entry): entry is typeof entry & { image_url: string } => entry.image_url != null)
    .sort(
      (a, b) =>
        GUIDE_KINDS.indexOf(a.kind) - GUIDE_KINDS.indexOf(b.kind) ||
        sortValue(a.row.sort_order) - sortValue(b.row.sort_order) ||
        a.index - b.index,
    )
    .map(({ row, index, image_url, kind }) => ({
      id: row.id != null ? String(row.id) : `row-${index}`,
      kind,
      image_url,
      aspect: toAspect(row.image_width, row.image_height),
      caption: row.caption?.trim() || null,
    }));
}

export function guideKnownEmpty(
  photos: MosqueGuidePhoto[] | undefined,
  checkedAt: number,
  now: number,
): boolean {
  if (!photos || photos.length > 0) return false;
  return checkedAt > 0 && now - checkedAt < GUIDE_FRESH_MS;
}
