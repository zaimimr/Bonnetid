export const NISAB_GOLD_GRAMS = 87.48;
export const NISAB_SILVER_GRAMS = 612.36;
export const ZAKAT_DIVISOR = 40;
export const MAX_AMOUNT_DIGITS = 12;

export const PURE_GOLD_KARAT = 24;
export const GOLD_KARATS = [24, 22, 21, 18, 14] as const;
export type GoldKarat = (typeof GOLD_KARATS)[number];

export const ZAKAT_ASSETS = [
  'cash',
  'lent',
  'gold',
  'silver',
  'stock',
  'receivables',
  'investments',
] as const;
export type ZakatAsset = (typeof ZAKAT_ASSETS)[number];

export const ZAKAT_DEBTS = ['debtsDue', 'instalments'] as const;
export type ZakatDebt = (typeof ZAKAT_DEBTS)[number];

export const NISAB_BASES = ['silver', 'gold'] as const;
export type NisabBasis = (typeof NISAB_BASES)[number];

export const ZAKAT_AMOUNT_FIELDS = [
  'cash',
  'lent',
  'goldGrams',
  'goldPrice',
  'silverGrams',
  'silverPrice',
  'stock',
  'receivables',
  'investments',
  'debtsDue',
  'instalments',
] as const;
export type ZakatAmountField = (typeof ZAKAT_AMOUNT_FIELDS)[number];

export const DECIMAL_FIELDS: readonly ZakatAmountField[] = [
  'goldGrams',
  'goldPrice',
  'silverGrams',
  'silverPrice',
];

export type ZakatForm = Record<ZakatAmountField, string> & {
  goldKarat: GoldKarat;
  nisabBasis: NisabBasis;
};

export const EMPTY_ZAKAT_FORM: ZakatForm = {
  cash: '',
  lent: '',
  goldGrams: '',
  goldPrice: '',
  silverGrams: '',
  silverPrice: '',
  stock: '',
  receivables: '',
  investments: '',
  debtsDue: '',
  instalments: '',
  goldKarat: PURE_GOLD_KARAT,
  nisabBasis: 'silver',
};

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
  return (basis === 'gold' ? NISAB_GOLD_GRAMS : NISAB_SILVER_GRAMS) * value;
}

function positive(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function goldValue(grams: number, karat: GoldKarat, pricePerGram: number): number {
  return (positive(grams) * karat * positive(pricePerGram)) / PURE_GOLD_KARAT;
}

export function silverValue(grams: number, pricePerGram: number): number {
  return positive(grams) * positive(pricePerGram);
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

export type ZakatSummary = ZakatResult & { gold: number; silver: number; debts: number };

export function zakatFromForm(form: ZakatForm): ZakatSummary {
  const amount = (field: ZakatAmountField) => parseAmount(form[field]);
  const gold = goldValue(amount('goldGrams'), form.goldKarat, amount('goldPrice'));
  const silver = silverValue(amount('silverGrams'), amount('silverPrice'));
  const debts = ZAKAT_DEBTS.reduce((sum, debt) => sum + amount(debt), 0);
  const result = calculateZakat({
    assets: {
      cash: amount('cash'),
      lent: amount('lent'),
      gold,
      silver,
      stock: amount('stock'),
      receivables: amount('receivables'),
      investments: amount('investments'),
    },
    debts,
    nisab: nisabAmount(
      form.nisabBasis,
      amount(form.nisabBasis === 'gold' ? 'goldPrice' : 'silverPrice'),
    ),
  });
  return { ...result, gold, silver, debts };
}

export function formatAmount(amount: number, language: string): string {
  const separator = language === 'nb' ? '\u00a0' : ',';
  return String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}
