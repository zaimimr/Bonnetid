import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_ZAKAT_FORM } from './zakat.ts';
import {
  addSaved,
  formatSavedDate,
  localDate,
  MAX_SAVED,
  removeSaved,
  restoreForm,
  savedName,
  type SavedZakat,
} from './zakatSaved.ts';

function entry(id: string): SavedZakat {
  return {
    id,
    name: `Ramadan ${id}`,
    date: '2027-02-20',
    status: 'due',
    zakat: 5000,
    wealth: 200000,
    nisab: 6123.6,
    form: { ...EMPTY_ZAKAT_FORM, cash: '200000', silverPrice: '10' },
  };
}

test('names are trimmed, single spaced and at most 40 characters', () => {
  assert.equal(savedName('  Ramadan   1448 \n'), 'Ramadan 1448');
  assert.equal(savedName('   '), '');
  assert.equal(savedName('a'.repeat(60)).length, 40);
});

test('the date is the local calendar day and is shown as dd.mm.yyyy', () => {
  assert.equal(localDate(new Date(2027, 1, 8, 23, 59)), '2027-02-08');
  assert.equal(localDate(new Date(2026, 11, 29, 0, 0)), '2026-12-29');
  assert.equal(formatSavedDate('2027-02-08'), '08.02.2027');
  assert.equal(formatSavedDate('garbage'), '');
});

test('a new calculation goes first and the list stops at the limit', () => {
  let list: SavedZakat[] = [];
  for (let index = 0; index < MAX_SAVED + 5; index += 1) list = addSaved(list, entry(String(index)));
  assert.equal(list.length, MAX_SAVED);
  assert.equal(list[0].id, String(MAX_SAVED + 4));
  assert.equal(list[MAX_SAVED - 1].id, '5');
});

test('saving the same id again replaces it', () => {
  const list = addSaved(addSaved([], entry('a')), { ...entry('a'), name: 'Ny' });
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Ny');
});

test('delete removes only that calculation', () => {
  const list = [entry('a'), entry('b'), entry('c')];
  assert.deepEqual(
    removeSaved(list, 'b').map((item) => item.id),
    ['a', 'c'],
  );
  assert.equal(removeSaved(list, 'x').length, 3);
});

test('a stored form is read back field by field, anything odd falls back to empty', () => {
  const form = { ...EMPTY_ZAKAT_FORM, cash: '1000', goldGrams: '12,5', goldKarat: 18, nisabBasis: 'gold' };
  assert.deepEqual(restoreForm(form), form);
  assert.deepEqual(restoreForm(null), EMPTY_ZAKAT_FORM);
  assert.deepEqual(restoreForm('x'), EMPTY_ZAKAT_FORM);
  assert.deepEqual(
    restoreForm({ cash: 5, lent: '12abc', goldKarat: 10, nisabBasis: 'amount', extra: 'x' }),
    { ...EMPTY_ZAKAT_FORM, lent: '12' },
  );
});
