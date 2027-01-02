import { palette } from '@/theme/tokens';

export const ink = {
  page: palette.neutral50,
  card: palette.neutral0,
  line: palette.neutral200,
  track: '#E4EAE7',
  mark: palette.neutral300,
  accent: palette.emerald600,
  text: palette.neutral900,
  body: palette.neutral700,
  muted: palette.neutral500,
  white: palette.neutral0,
  goldPage: palette.gold50,
  gold50: palette.gold50,
  gold100: palette.gold100,
  gold400: palette.gold400,
  gold600: palette.gold600,
  gold700: palette.gold700,
  gold800: palette.gold800,
  night950: palette.night950,
  night900: palette.night900,
  night800: palette.night800,
  night700: palette.night700,
  nightDot: '#3A4B43',
  mist100: palette.mist100,
  mist300: palette.mist300,
  mist500: palette.mist500,
  onWhite: palette.neutral900,
  onWhiteMuted: palette.neutral500,
} as const;

export type Ink = Record<keyof typeof ink, string>;

export const darkInk: Ink = {
  ...ink,
  page: palette.night950,
  card: palette.night900,
  line: palette.night700,
  track: palette.night700,
  mark: ink.nightDot,
  text: palette.mist100,
  body: palette.mist300,
  muted: palette.mist500,
  goldPage: palette.night950,
  gold50: palette.gold900,
  gold100: palette.artGoldSoftNight,
  gold600: palette.gold400,
  gold700: palette.gold200,
  gold800: palette.gold200,
};

export const BRAND_OPTIONS = [palette.emerald600, '#1F4E8C', '#7A2E3B', '#4A3F8C'] as const;

export type Brand = {
  b: string;
  s: string;
  t: string;
  d: string;
  m: string;
  name: string;
  soft: string;
  onSoft: string;
  art: string;
};

function mix(hex: string, weight: number, to: number): string {
  const n = parseInt(hex.slice(1), 16);
  return (
    '#' +
    [n >> 16, (n >> 8) & 255, n & 255]
      .map((v) => Math.round(v * (1 - weight) + to * weight))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function brandColors(hex: string, dark = false): Brand {
  const [s, t, d, m] = [mix(hex, 0.9, 255), mix(hex, 0.8, 255), mix(hex, 0.3, 0), mix(hex, 0.45, 255)];
  const soft = mix(hex, 0.6, 0);
  return dark
    ? { b: hex, s, t, d, m, name: m, soft, onSoft: t, art: soft }
    : { b: hex, s, t, d, m, name: hex, soft: s, onSoft: d, art: t };
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export const num = { fontVariant: ['tabular-nums' as const] };
