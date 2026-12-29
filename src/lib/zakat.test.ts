import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateZakat,
  EMPTY_ZAKAT_FORM,
  goldValue,
  silverValue,
  zakatFromForm,
  formatAmount,
  nisabAmount,
  parseAmount,
  sanitizeAmount,
} from './zakat.ts';

test('nisab is 87.48 g gold or 612.36 g silver at the typed price', () => {
  assert.equal(nisabAmount('gold', 1000), 87480);
  assert.ok(Math.abs((nisabAmount('silver', 10) ?? 0) - 6123.6) < 1e-9);
});

test('no nisab without a price', () => {
  assert.equal(nisabAmount('gold', 0), null);
  assert.equal(nisabAmount('silver', Number.NaN), null);
  assert.equal(nisabAmount('silver', -5), null);
});

test('2.5 % of assets minus debts when at or above nisab', () => {
  const result = calculateZakat({
    assets: { cash: 160000, lent: 5000, gold: 20000, silver: 5000, stock: 15000, receivables: 5000, investments: 20000 },
    debts: 30000,
    nisab: 87480,
  });
  assert.deepEqual(result, { status: 'due', wealth: 200000, nisab: 87480, zakat: 5000 });
});

test('exactly at nisab is due, one krone under is not', () => {
  assert.equal(calculateZakat({ assets: { cash: 87480 }, debts: 0, nisab: 87480 }).status, 'due');
  const under = calculateZakat({ assets: { cash: 87479 }, debts: 0, nisab: 87480 });
  assert.equal(under.status, 'below');
  assert.equal(under.zakat, 0);
});

test('debts larger than assets give zero wealth, never negative zakat', () => {
  const result = calculateZakat({ assets: { cash: 1000 }, debts: 5000, nisab: 6000 });
  assert.deepEqual(result, { status: 'below', wealth: 0, nisab: 6000, zakat: 0 });
});

test('without nisab nothing is calculated', () => {
  const result = calculateZakat({ assets: { cash: 500000 }, debts: 0, nisab: null });
  assert.deepEqual(result, { status: 'needsNisab', wealth: 500000, nisab: null, zakat: 0 });
  assert.equal(calculateZakat({ assets: {}, debts: 0, nisab: 0 }).status, 'needsNisab');
});

test('zakat is rounded to whole kroner', () => {
  assert.equal(calculateZakat({ assets: { cash: 100010 }, debts: 0, nisab: 1 }).zakat, 2500);
  assert.equal(calculateZakat({ assets: { cash: 100020 }, debts: 0, nisab: 1 }).zakat, 2501);
  assert.equal(calculateZakat({ assets: { cash: 100060 }, debts: 0, nisab: 1 }).zakat, 2502);
  assert.equal(calculateZakat({ assets: { cash: 999999999980 }, debts: 0, nisab: 1 }).zakat, 25000000000);
});

test('negative inputs count as zero', () => {
  const result = calculateZakat({ assets: { cash: -500, lent: 1000 }, debts: -200, nisab: 500 });
  assert.equal(result.wealth, 1000);
});

test('whole amount fields keep digits only', () => {
  assert.equal(sanitizeAmount('12 345 kr', false), '12345');
  assert.equal(sanitizeAmount('1.000,50', false), '1000');
  assert.equal(sanitizeAmount('1.000', false), '1000');
  assert.equal(sanitizeAmount('12,5', false), '12');
  assert.equal(sanitizeAmount('-40', false), '40');
  assert.equal(sanitizeAmount('1234567890123456', false), '123456789012');
});

test('price fields keep one decimal separator and two decimals', () => {
  assert.equal(sanitizeAmount('9,857', true), '9,85');
  assert.equal(sanitizeAmount('9.8', true), '9.8');
  assert.equal(sanitizeAmount('1.234,5', true), '1.23');
  assert.equal(sanitizeAmount('12,', true), '12,');
  assert.equal(sanitizeAmount('abc', true), '');
});

test('Arabic-Indic and Persian digits are read as numbers', () => {
  assert.equal(sanitizeAmount('\u0661\u0662\u0663\u0664', false), '1234');
  assert.equal(sanitizeAmount('\u06f1\u06f2\u06f3', false), '123');
  assert.equal(sanitizeAmount('\u0669\u066b\u0665', true), '9.5');
  assert.equal(sanitizeAmount('\u0661\u066c\u0660\u0660\u0660', false), '1000');
  assert.equal(sanitizeAmount('\u0661\u0662\u066b\u0665', false), '12');
  assert.equal(sanitizeAmount('1\u0662\u06f3', false), '123');
  assert.equal(parseAmount(sanitizeAmount('\u06f9\u066b\u06f8\u06f5\u06f7', true)), 9.85);
});

test('parse reads comma and dot as decimal', () => {
  assert.equal(parseAmount('9,85'), 9.85);
  assert.equal(parseAmount('9.85'), 9.85);
  assert.equal(parseAmount('12,'), 12);
  assert.equal(parseAmount(''), 0);
  assert.equal(parseAmount(','), 0);
});

test('amounts are grouped the Norwegian way in nb and with commas elsewhere', () => {
  assert.equal(formatAmount(1234567, 'nb'), '1\u00a0234\u00a0567');
  assert.equal(formatAmount(1234567, 'en'), '1,234,567');
  assert.equal(formatAmount(999, 'nb'), '999');
  assert.equal(formatAmount(6123.6, 'ar'), '6,124');
  assert.equal(formatAmount(0, 'ur'), '0');
});

test('gold is valued by weight and karat from the 24K price per gram', () => {
  assert.equal(goldValue(10, 24, 900), 9000);
  assert.equal(goldValue(10, 22, 900), 8250);
  assert.equal(goldValue(10, 21, 900), 7875);
  assert.equal(goldValue(10, 18, 900), 6750);
  assert.equal(goldValue(10, 14, 900), 5250);
  assert.equal(goldValue(0, 24, 900), 0);
  assert.equal(goldValue(10, 24, Number.NaN), 0);
  assert.equal(goldValue(-10, 24, 900), 0);
});

test('silver is valued by weight at the typed price per gram', () => {
  assert.equal(silverValue(200, 10), 2000);
  assert.equal(silverValue(200, 0), 0);
  assert.equal(silverValue(-1, 10), 0);
});

test('an empty form starts on the silver nisab and needs a price', () => {
  assert.equal(EMPTY_ZAKAT_FORM.nisabBasis, 'silver');
  assert.deepEqual(zakatFromForm(EMPTY_ZAKAT_FORM), {
    status: 'needsNisab',
    wealth: 0,
    nisab: null,
    zakat: 0,
    gold: 0,
    silver: 0,
    debts: 0,
  });
});

test('form: every group is added, both debts are deducted, one fortieth is due', () => {
  const result = zakatFromForm({
    ...EMPTY_ZAKAT_FORM,
    cash: '150000',
    lent: '10000',
    goldGrams: '20',
    goldKarat: 18,
    goldPrice: '1000',
    silverGrams: '500',
    silverPrice: '10',
    stock: '30000',
    receivables: '5000',
    investments: '40000',
    debtsDue: '25000',
    instalments: '30000',
  });
  assert.equal(result.gold, 15000);
  assert.equal(result.silver, 5000);
  assert.equal(result.debts, 55000);
  assert.equal(result.wealth, 200000);
  assert.ok(Math.abs((result.nisab ?? 0) - 6123.6) < 1e-9);
  assert.equal(result.status, 'due');
  assert.equal(result.zakat, 5000);
});

test('form: the chosen basis decides the nisab, from the same price as the holdings', () => {
  const form = { ...EMPTY_ZAKAT_FORM, cash: '50000', goldPrice: '1000', silverPrice: '10' };
  const silver = zakatFromForm(form);
  assert.equal(silver.status, 'due');
  assert.equal(silver.zakat, 1250);
  const gold = zakatFromForm({ ...form, nisabBasis: 'gold' });
  assert.equal(gold.nisab, 87480);
  assert.equal(gold.status, 'below');
  assert.equal(gold.zakat, 0);
});

test('form: the price of the other metal does not give a nisab', () => {
  const result = zakatFromForm({ ...EMPTY_ZAKAT_FORM, cash: '50000', goldPrice: '1000' });
  assert.equal(result.status, 'needsNisab');
  assert.equal(result.wealth, 50000);
});

test('form: decimal comma in grams and price', () => {
  const result = zakatFromForm({
    ...EMPTY_ZAKAT_FORM,
    silverGrams: '612,36',
    silverPrice: '9,85',
  });
  assert.ok(Math.abs(result.silver - 6031.746) < 1e-6);
  assert.equal(result.status, 'due');
  assert.equal(result.zakat, 151);
});
