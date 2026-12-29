import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMPTY_FAST_KAZA,
  MAX_OWED_FASTS,
  MISSED_DAYS_KEPT,
  adjustOwed,
  isMissedDay,
  madeUpOne,
  markMissedDay,
  parseFastKaza,
  unmarkMissedDay,
} from './fastKaza.ts';

test('a missed day adds one fast, and only once per day', () => {
  const once = markMissedDay(EMPTY_FAST_KAZA, '2027-02-10');
  const twice = markMissedDay(once, '2027-02-10');
  assert.equal(once.owed, 1);
  assert.equal(twice, once);
  assert.equal(isMissedDay(twice, '2027-02-10'), true);
  assert.equal(markMissedDay(twice, '2027-02-11').owed, 2);
});

test('undoing a missed day takes the fast back', () => {
  const marked = markMissedDay(markMissedDay(EMPTY_FAST_KAZA, '2027-02-10'), '2027-02-11');
  const undone = unmarkMissedDay(marked, '2027-02-11');
  assert.deepEqual(undone, { owed: 1, missedDays: ['2027-02-10'] });
  assert.equal(unmarkMissedDay(undone, '2027-02-11'), undone);
});

test('undo never goes below zero after a manual correction', () => {
  const marked = markMissedDay(EMPTY_FAST_KAZA, '2027-02-10');
  const corrected = adjustOwed(marked, -1);
  assert.deepEqual(unmarkMissedDay(corrected, '2027-02-10'), { owed: 0, missedDays: [] });
});

test('plus and minus stay between zero and the maximum', () => {
  assert.equal(adjustOwed(EMPTY_FAST_KAZA, -1), EMPTY_FAST_KAZA);
  assert.equal(adjustOwed(EMPTY_FAST_KAZA, 1).owed, 1);
  const full = { owed: MAX_OWED_FASTS, missedDays: [] };
  assert.equal(adjustOwed(full, 1), full);
  assert.equal(markMissedDay(full, '2027-02-10').owed, MAX_OWED_FASTS);
});

test('making one up counts down and keeps the missed days', () => {
  const marked = markMissedDay(adjustOwed(EMPTY_FAST_KAZA, 2), '2027-02-10');
  assert.deepEqual(madeUpOne(marked), { owed: 2, missedDays: ['2027-02-10'] });
  assert.equal(madeUpOne(EMPTY_FAST_KAZA), EMPTY_FAST_KAZA);
});

test('only the newest missed days are kept', () => {
  let kaza = EMPTY_FAST_KAZA;
  for (let day = 1; day <= MISSED_DAYS_KEPT + 5; day += 1) {
    kaza = markMissedDay(kaza, `2027-${String(Math.ceil(day / 28)).padStart(2, '0')}-${String(((day - 1) % 28) + 1).padStart(2, '0')}`);
  }
  assert.equal(kaza.owed, MISSED_DAYS_KEPT + 5);
  assert.equal(kaza.missedDays.length, MISSED_DAYS_KEPT);
  assert.equal(isMissedDay(kaza, '2027-01-01'), false);
});

test('stored data is read defensively', () => {
  assert.deepEqual(parseFastKaza(null), EMPTY_FAST_KAZA);
  assert.deepEqual(parseFastKaza({ owed: -3, missedDays: 'x' }), EMPTY_FAST_KAZA);
  assert.deepEqual(parseFastKaza({ owed: 4.7, missedDays: ['2027-02-11', 5, 'bad', '2027-02-10', '2027-02-11'] }), {
    owed: 4,
    missedDays: ['2027-02-10', '2027-02-11'],
  });
  assert.equal(parseFastKaza({ owed: 5000 }).owed, MAX_OWED_FASTS);
});
