const BOLD_CHARACTER_WIDTH = 9.2;
const BADGE_CHARACTER_WIDTH = 7.5;
const BADGE_PADDING = 16;
const BADGE_GAP = 8;

export const MAX_GLYPH_SCALE = 1.4;

export type NameColumn = {
  rowWidth: number;
  rowPadding: number;
  gap: number;
  fixedWidths: number[];
};

export function nameColumnWidth({ rowWidth, rowPadding, gap, fixedWidths }: NameColumn): number {
  const fixed = fixedWidths.reduce((sum, width) => sum + width, 0);
  return Math.max(0, rowWidth - 2 * rowPadding - fixed - gap * fixedWidths.length);
}

export function nowBadgeFits(
  nameWidth: number,
  names: string[],
  badge: string,
  scale: number,
): boolean {
  const longest = names.reduce((length, name) => Math.max(length, name.length), 0);
  const nameNeeds = longest * BOLD_CHARACTER_WIDTH * scale;
  const badgeNeeds = BADGE_PADDING + badge.length * BADGE_CHARACTER_WIDTH * scale;
  return nameNeeds + BADGE_GAP + badgeNeeds <= nameWidth;
}

export function glyphSize(size: number, scale: number): number {
  return Math.round(size * Math.min(Math.max(scale, 1), MAX_GLYPH_SCALE));
}
