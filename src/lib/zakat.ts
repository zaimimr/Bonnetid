export const NISAB_GOLD_GRAMS = 87.48;
export const NISAB_SILVER_GRAMS = 612.36;
export const ZAKAT_DIVISOR = 40;
export const MAX_AMOUNT_DIGITS = 12;

export const ZAKAT_ASSETS = ['cash', 'bank', 'gold', 'silver', 'investments', 'receivables'] as const;
export type ZakatAsset = (typeof ZAKAT_ASSETS)[number];

export const NISAB_BASES = ['gold', 'silver', 'amount'] as const;
export type NisabBasis = (typeof NISAB_BASES)[number];

export type ZakatStatus = 'needsNisab' | 'below' | 'due';

export type ZakatResult = {
  status: ZakatStatus;
  wealth: number;
  nisab: number | null;
  zakat: number;
};

const ARABIC_INDIC_ZERO = 0x0660;
const PERSIAN_ZERO = 0x06f0;

export function toAsciiDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - ARABIC_INDIC_ZERO))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - PERSIAN_ZERO))
    .replace(/\u066b/g, '.');
}

export function sanitizeAmount(text: string, decimals: boolean): string {
  const cleaned = toAsciiDigits(text).replace(/[^0-9.,]/g, '');
  const separatorAt = decimals ? cleaned.search(/[.,]/) : -1;
  if (separatorAt === -1) {
    return cleaned.replace(/[.,]\d{1,2}$/, '').replace(/[.,]/g, '').slice(0, MAX_AMOUNT_DIGITS);
  }
  const whole = cleaned.slice(0, separatorAt).slice(0, MAX_AMOUNT_DIGITS);
  const fraction = cleaned.slice(separatorAt + 1).replace(/[.,]/g, '').slice(0, 2);
  return `${whole}${cleaned[separatorAt]}${fraction}`;
}

export function parseAmount(text: string): number {
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function nisabAmount(basis: NisabBasis, value: number): number | null {
  if (!(value > 0)) return null;
  if (basis === 'gold') return NISAB_GOLD_GRAMS * value;
  if (basis === 'silver') return NISAB_SILVER_GRAMS * value;
  return value;
}

export function calculateZakat(input: {
  assets: Partial<Record<ZakatAsset, number>>;
  debts: number;
  nisab: number | null;
}): ZakatResult {
  const total = ZAKAT_ASSETS.reduce((sum, asset) => sum + Math.max(0, input.assets[asset] ?? 0), 0);
  const wealth = Math.max(0, total - Math.max(0, input.debts));
  if (input.nisab === null || !(input.nisab > 0)) {
    return { status: 'needsNisab', wealth, nisab: null, zakat: 0 };
  }
  if (wealth < input.nisab) return { status: 'below', wealth, nisab: input.nisab, zakat: 0 };
  return { status: 'due', wealth, nisab: input.nisab, zakat: Math.round(wealth / ZAKAT_DIVISOR) };
}

export function formatAmount(amount: number, language: string): string {
  const separator = language === 'nb' ? '\u00a0' : ',';
  return String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}
