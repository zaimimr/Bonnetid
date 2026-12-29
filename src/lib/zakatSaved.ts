import {
  DECIMAL_FIELDS,
  EMPTY_ZAKAT_FORM,
  GOLD_KARATS,
  NISAB_BASES,
  sanitizeAmount,
  ZAKAT_AMOUNT_FIELDS,
  type GoldKarat,
  type NisabBasis,
  type ZakatForm,
  type ZakatStatus,
} from './zakat.ts';

export const MAX_SAVED = 20;
export const MAX_NAME_LENGTH = 40;

export type SavedZakat = {
  id: string;
  name: string;
  date: string;
  status: ZakatStatus;
  zakat: number;
  wealth: number;
  nisab: number | null;
  form: ZakatForm;
};

export function savedName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trim();
}

export function localDate(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function formatSavedDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '';
}

export function restoreForm(value: unknown): ZakatForm {
  const source = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const form: ZakatForm = { ...EMPTY_ZAKAT_FORM };
  for (const field of ZAKAT_AMOUNT_FIELDS) {
    const text = source[field];
    if (typeof text === 'string') form[field] = sanitizeAmount(text, DECIMAL_FIELDS.includes(field));
  }
  if ((GOLD_KARATS as readonly unknown[]).includes(source.goldKarat)) {
    form.goldKarat = source.goldKarat as GoldKarat;
  }
  if ((NISAB_BASES as readonly unknown[]).includes(source.nisabBasis)) {
    form.nisabBasis = source.nisabBasis as NisabBasis;
  }
  return form;
}

export function addSaved(list: SavedZakat[], entry: SavedZakat): SavedZakat[] {
  return [entry, ...list.filter((item) => item.id !== entry.id)].slice(0, MAX_SAVED);
}

export function removeSaved(list: SavedZakat[], id: string): SavedZakat[] {
  return list.filter((item) => item.id !== id);
}
