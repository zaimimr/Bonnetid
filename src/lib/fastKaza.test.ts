import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMPTY_FAST_KAZA,
  MAX_OWED_FASTS,
  MISSED_DAYS_KEPT,
  applyExemptDays,
  hasMadeUpOn,
  isMissedDay,
  markMissedDay,
  owedBreakdown,
  parseFastKaza,
  ramadanFastDays,
  recordMadeUp,
  setOwed,
  toggleFastDay,
  undoMadeUp,
  unmarkMissedDay,
} from './fastKaza.ts';

const RAMADAN = ['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12'];

test('a missed day adds one fast, and only once per day', () => {
  const once = markMissedDay(EMPTY_FAST_KAZA, '2027-02-10', 1448);
  const twice = markMissedDay(once, '2027-02-10', 1448);
  assert.equal(once.owed, 1);
  assert.equal(twice, once);
  assert.equal(isMissedDay(twice, '2027-02-10'), true);
  assert.equal(markMissedDay(twice, '2027-02-11', 1448).owed, 2);
});

test('marking a missed day as fasted takes the fast back', () => {
  const marked = markMissedDay(markMissedDay(EMPTY_FAST_KAZA, '2027-02-10', 1448), '2027-02-11', 1448);
  const undone = unmarkMissedDay(marked, '2027-02-11');
  assert.equal(undone.owed, 1);
  assert.deepEqual(undone.missedDays, ['2027-02-10']);
  assert.deepEqual(undone.fastedDays, ['2027-02-11']);
  assert.deepEqual(undone.years, { '2027-02-10': 1448 });
  assert.equal(unmarkMissedDay(undone, '2027-02-11'), undone);
});

test('a tap switches a day between fasted and missed', () => {
  const missed = toggleFastDay(EMPTY_FAST_KAZA, '2027-02-10', 1448);
  assert.equal(isMissedDay(missed, '2027-02-10'), true);
  const fasted = toggleFastDay(missed, '2027-02-10', 1448);
  assert.equal(isMissedDay(fasted, '2027-02-10'), false);
  assert.equal(fasted.owed, 0);
  assert.deepEqual(toggleFastDay(fasted, '2027-02-10', 1448).fastedDays, []);
});

test('the count never goes below zero or above the maximum', () => {
  const marked = markMissedDay(EMPTY_FAST_KAZA, '2027-02-10', 1448);
  assert.equal(unmarkMissedDay(setOwed(marked, 0), '2027-02-10').owed, 0);
  assert.equal(setOwed(EMPTY_FAST_KAZA, -4), EMPTY_FAST_KAZA);
  assert.equal(setOwed(EMPTY_FAST_KAZA, 5000).owed, MAX_OWED_FASTS);
  const full = setOwed(EMPTY_FAST_KAZA, MAX_OWED_FASTS);
  assert.equal(markMissedDay(full, '2027-02-10', 1448).owed, MAX_OWED_FASTS);
});

test('the days of Ramadan are fasted, missed or still to come', () => {
  const kaza = markMissedDay(EMPTY_FAST_KAZA, '2027-02-09', 1448);
  const days = RAMADAN.map((isoDate, index) => ({ isoDate, day: index + 1 }));
  assert.deepEqual(
    ramadanFastDays(kaza, days, '2027-02-10').map((day) => day.state),
    ['fasted', 'missed', 'fasted', 'upcoming', 'upcoming'],
  );
});

test('days in exempt mode count as missed up to today', () => {
  const kaza = applyExemptDays(EMPTY_FAST_KAZA, RAMADAN, 1448, '2027-02-09', '2027-02-11');
  assert.deepEqual(kaza.missedDays, ['2027-02-09', '2027-02-10', '2027-02-11']);
  assert.equal(kaza.owed, 3);
  assert.equal(applyExemptDays(kaza, RAMADAN, 1448, '2027-02-09', '2027-02-11'), kaza);
  assert.equal(applyExemptDays(kaza, RAMADAN, 1448, null, '2027-02-12'), kaza);
});

test('a day marked as fasted stays fasted in exempt mode', () => {
  const exempt = applyExemptDays(EMPTY_FAST_KAZA, RAMADAN, 1448, '2027-02-09', '2027-02-10');
  const corrected = unmarkMissedDay(exempt, '2027-02-10');
  const next = applyExemptDays(corrected, RAMADAN, 1448, '2027-02-09', '2027-02-11');
  assert.deepEqual(next.missedDays, ['2027-02-09', '2027-02-11']);
});

test('a fast made up today is recorded once and counts down', () => {
  const owing = setOwed(EMPTY_FAST_KAZA, 2);
  const once = recordMadeUp(owing, '2027-04-05');
  assert.equal(once.owed, 1);
  assert.equal(hasMadeUpOn(once, '2027-04-05'), true);
  assert.equal(recordMadeUp(once, '2027-04-05'), once);
  assert.deepEqual(recordMadeUp(once, '2027-04-08').madeUp, ['2027-04-05', '2027-04-08']);
  assert.equal(recordMadeUp(EMPTY_FAST_KAZA, '2027-04-05'), EMPTY_FAST_KAZA);
  assert.deepEqual(undoMadeUp(once, '2027-04-05'), owing);
});

test('owed fasts are listed per Ramadan, the rest belongs to earlier years', () => {
  let kaza = setOwed(EMPTY_FAST_KAZA, 4);
  kaza = markMissedDay(kaza, '2026-02-20', 1447);
  kaza = markMissedDay(kaza, '2027-02-09', 1448);
  kaza = markMissedDay(kaza, '2027-02-10', 1448);
  assert.deepEqual(owedBreakdown(kaza), {
    years: [
      { year: 1448, count: 2 },
      { year: 1447, count: 1 },
    ],
    earlier: 4,
  });
  const madeUp = setOwed(kaza, 2);
  assert.deepEqual(owedBreakdown(madeUp), { years: [{ year: 1448, count: 2 }], earlier: 0 });
});

test('only the newest missed days are kept', () => {
  let kaza = EMPTY_FAST_KAZA;
  for (let day = 1; day <= MISSED_DAYS_KEPT + 5; day += 1) {
    const month = String(Math.ceil(day / 28)).padStart(2, '0');
    kaza = markMissedDay(kaza, `2027-${month}-${String(((day - 1) % 28) + 1).padStart(2, '0')}`, 1448);
  }
  assert.equal(kaza.owed, MISSED_DAYS_KEPT + 5);
  assert.equal(kaza.missedDays.length, MISSED_DAYS_KEPT);
  assert.equal(Object.keys(kaza.years).length, MISSED_DAYS_KEPT);
  assert.equal(isMissedDay(kaza, '2027-01-01'), false);
});

test('data stored by the old counter is still read', () => {
  assert.deepEqual(parseFastKaza({ owed: 3, missedDays: ['2027-02-10'] }), {
    owed: 3,
    missedDays: ['2027-02-10'],
    fastedDays: [],
    years: {},
    madeUp: [],
  });
  assert.deepEqual(owedBreakdown(parseFastKaza({ owed: 3, missedDays: ['2027-02-10'] })), {
    years: [],
    earlier: 3,
  });
});

test('stored data is read defensively', () => {
  assert.deepEqual(parseFastKaza(null), EMPTY_FAST_KAZA);
  assert.deepEqual(parseFastKaza({ owed: -3, missedDays: 'x', years: 4, madeUp: [7] }), EMPTY_FAST_KAZA);
  assert.deepEqual(
    parseFastKaza({
      owed: 4.7,
      missedDays: ['2027-02-11', 5, 'bad', '2027-02-10', '2027-02-11'],
      fastedDays: ['2027-02-10', '2027-02-12'],
      years: { '2027-02-10': 1448, '2027-02-11': 'x', '2026-01-01': 1447 },
      madeUp: ['2027-04-05', '2027-04-05'],
    }),
    {
      owed: 4,
      missedDays: ['2027-02-10', '2027-02-11'],
      fastedDays: ['2027-02-12'],
      years: { '2027-02-10': 1448 },
      madeUp: ['2027-04-05'],
    },
  );
  assert.equal(parseFastKaza({ owed: 5000 }).owed, MAX_OWED_FASTS);
});
