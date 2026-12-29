export const MADHHABS = ['hanafi', 'shafii', 'maliki', 'hanbali'] as const;

export type Madhhab = (typeof MADHHABS)[number];

export type MadhhabAsrMethod = 'shadow_1x' | 'shadow_2x';

export function asrMethodForMadhhab(madhhab: Madhhab): MadhhabAsrMethod {
  return madhhab === 'hanafi' ? 'shadow_2x' : 'shadow_1x';
}

export function madhhabFromAsrMethod(asrMethod: unknown): Madhhab | null {
  return asrMethod === 'shadow_2x' ? 'hanafi' : null;
}

export function parseMadhhab(value: unknown): Madhhab | null {
  return MADHHABS.find((madhhab) => madhhab === value) ?? null;
}
