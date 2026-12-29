import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DAYS_KEPT,
  EMPTY_FAST_KAZA,
  MAX_EARLIER_FASTS,
  applyExemptDays,
  dayAndMonth,
  fastAnswer,
  madeUpDays,
  owedFasts,
  parseFastKaza,
  ramadanFastDays,
  recentDays,
  recentRamadanYear,
  recordMadeUp,
  removeMadeUp,
  setEarlier,
  setFastDay,
  shiftIsoDay,
  toggleFastDay,
  type FastKaza,
  type RamadanDay,
} from './fastKaza.ts';

function ramadan(firstIso: string, length: number): RamadanDay[] {
  return Array.from({ length }, (_, index) => ({
    isoDate: shiftIsoDay(firstIso, index),
    day: index + 1,
  }));
}

function notFasted(kaza: FastKaza, ...days: string[]): FastKaza {
  return days.reduce((next, day) => setFastDay(next, day, false), kaza);
}

const RAMADAN_1448 = ramadan('2027-02-08', 30);
const RAMADAN_1447 = ramadan('2026-02-18', 29);

test('a day not fasted is owed once, and a tap takes it back', () => {
  const once = toggleFastDay(EMPTY_FAST_KAZA, '2027-02-10');
  assert.equal(owedFasts(once), 1);
  assert.equal(setFastDay(once, '2027-02-10', false), once);
  assert.equal(fastAnswer(once, '2027-02-10'), 'notFasted');
  const back = toggleFastDay(once, '2027-02-10');
  assert.equal(owedFasts(back), 0);
  assert.equal(fastAnswer(back, '2027-02-10'), 'fasted');
  assert.equal(fastAnswer(back, '2027-02-11'), null);
});

test('owed is the days not fasted plus earlier years minus the days made up', () => {
  let kaza = notFasted(EMPTY_FAST_KAZA, '2027-02-10', '2027-02-11', '2027-03-02');
  kaza = setEarlier(kaza, 4);
  assert.equal(owedFasts(kaza), 7);
  kaza = recordMadeUp(recordMadeUp(kaza, '2027-04-05'), '2027-04-08');
  assert.equal(owedFasts(kaza), 5);
  assert.equal(removeMadeUp(kaza, '2027-04-05').madeUp.length, 1);
  assert.equal(owedFasts(removeMadeUp(kaza, '2027-04-05')), 6);
});

test('a made up day is recorded once and only while something is owed', () => {
  assert.equal(recordMadeUp(EMPTY_FAST_KAZA, '2027-04-05'), EMPTY_FAST_KAZA);
  const owed = setEarlier(EMPTY_FAST_KAZA, 1);
  const once = recordMadeUp(owed, '2027-04-05');
  assert.deepEqual(once.madeUp, ['2027-04-05']);
  assert.equal(recordMadeUp(once, '2027-04-05'), once);
  assert.equal(recordMadeUp(once, '2027-04-06'), once);
  assert.equal(removeMadeUp(once, '2027-04-09'), once);
});

test('days made up pair off earlier years first, then the oldest day not fasted', () => {
  let kaza = notFasted(EMPTY_FAST_KAZA, '2027-02-20', '2027-02-10', '2027-03-01');
  kaza = setEarlier(kaza, 2);
  kaza = recordMadeUp(kaza, '2027-04-01');
  assert.deepEqual(madeUpDays(kaza), []);
  kaza = recordMadeUp(recordMadeUp(kaza, '2027-04-02'), '2027-04-03');
  assert.deepEqual(madeUpDays(kaza), ['2027-02-10']);
  kaza = recordMadeUp(kaza, '2027-04-04');
  assert.deepEqual(madeUpDays(kaza), ['2027-02-10', '2027-02-20']);
  assert.equal(owedFasts(kaza), 1);
});

test('a 30 day Ramadan across two Gregorian months shows every state', () => {
  let kaza = notFasted(EMPTY_FAST_KAZA, '2027-02-27', '2027-03-02');
  kaza = recordMadeUp(kaza, '2027-03-20');
  const days = ramadanFastDays(kaza, RAMADAN_1448, '2027-03-05');
  assert.equal(days.length, 30);
  assert.equal(days[0].isoDate, '2027-02-08');
  assert.equal(days[29].isoDate, '2027-03-09');
  assert.deepEqual(days[19], { isoDate: '2027-02-27', day: 20, state: 'madeUp' });
  assert.deepEqual(days[22], { isoDate: '2027-03-02', day: 23, state: 'notFasted' });
  assert.equal(days[25].state, 'fasted');
  assert.equal(days[26].state, 'upcoming');
  assert.equal(days.filter((day) => day.state === 'fasted').length, 24);
  assert.equal(dayAndMonth(days[20].isoDate), '28.2.');
  assert.equal(dayAndMonth(days[21].isoDate), '1.3.');
});

test('a 29 day Ramadan ends a day earlier and the count follows the grid', () => {
  const kaza = notFasted(EMPTY_FAST_KAZA, '2026-02-18', '2026-03-18');
  const days = ramadanFastDays(kaza, RAMADAN_1447, '2026-12-29');
  assert.equal(days.length, 29);
  assert.equal(days[28].isoDate, '2026-03-18');
  assert.equal(days.filter((day) => day.state === 'notFasted').length, owedFasts(kaza));
  assert.equal(days.some((day) => day.state === 'upcoming'), false);
});

test('toggling a made up day back to fasted moves the made up fast to the next owed day', () => {
  let kaza = notFasted(EMPTY_FAST_KAZA, '2027-02-10', '2027-02-11');
  kaza = recordMadeUp(kaza, '2027-04-05');
  assert.deepEqual(madeUpDays(kaza), ['2027-02-10']);
  assert.equal(owedFasts(kaza), 1);
  kaza = toggleFastDay(kaza, '2027-02-10');
  assert.deepEqual(kaza.madeUp, ['2027-04-05']);
  assert.deepEqual(madeUpDays(kaza), ['2027-02-11']);
  assert.equal(owedFasts(kaza), 0);
  kaza = toggleFastDay(kaza, '2027-02-11');
  assert.deepEqual(madeUpDays(kaza), []);
  assert.equal(owedFasts(kaza), 0);
  assert.equal(ramadanFastDays(kaza, RAMADAN_1448, '2027-03-09')[3].state, 'fasted');
});

test('days in exempt mode are marked not fasted up to today', () => {
  const days = RAMADAN_1448.map((day) => day.isoDate);
  const kaza = applyExemptDays(EMPTY_FAST_KAZA, days, '2027-02-26', '2027-03-01');
  assert.deepEqual(kaza.notFasted, ['2027-02-26', '2027-02-27', '2027-02-28', '2027-03-01']);
  assert.equal(owedFasts(kaza), 4);
  assert.equal(applyExemptDays(kaza, days, '2027-02-26', '2027-03-01'), kaza);
  assert.equal(applyExemptDays(kaza, days, null, '2027-03-01'), kaza);
  assert.equal(applyExemptDays(EMPTY_FAST_KAZA, days, '2027-01-01', '2027-02-07'), EMPTY_FAST_KAZA);
});

test('a day answered as fasted stays fasted in exempt mode', () => {
  const days = RAMADAN_1448.map((day) => day.isoDate);
  const fasted = setFastDay(EMPTY_FAST_KAZA, '2027-02-27', true);
  const kaza = applyExemptDays(fasted, days, '2027-02-26', '2027-02-28');
  assert.deepEqual(kaza.notFasted, ['2027-02-26', '2027-02-28']);
  assert.equal(fastAnswer(kaza, '2027-02-27'), 'fasted');
});

test('the earlier years count stays between zero and the maximum', () => {
  assert.equal(setEarlier(EMPTY_FAST_KAZA, -1), EMPTY_FAST_KAZA);
  assert.equal(setEarlier(EMPTY_FAST_KAZA, 2.9).earlier, 2);
  assert.equal(setEarlier(EMPTY_FAST_KAZA, 5000).earlier, MAX_EARLIER_FASTS);
  assert.equal(setEarlier(EMPTY_FAST_KAZA, Number.NaN), EMPTY_FAST_KAZA);
});

test('the most recent Ramadan is this hijri year from Ramadan on, otherwise last year', () => {
  assert.equal(recentRamadanYear({ year: 1448, month: 7 }), 1447);
  assert.equal(recentRamadanYear({ year: 1448, month: 9 }), 1448);
  assert.equal(recentRamadanYear({ year: 1448, month: 12 }), 1448);
  assert.equal(recentRamadanYear({ year: 1449, month: 1 }), 1448);
});

test('the days offered for a made up fast run back from today and skip recorded days', () => {
  const kaza = recordMadeUp(setEarlier(EMPTY_FAST_KAZA, 3), '2027-02-28');
  const days = recentDays(kaza, '2027-03-02');
  assert.equal(days.length, 29);
  assert.deepEqual(days.slice(0, 4), ['2027-03-02', '2027-03-01', '2027-02-27', '2027-02-26']);
  assert.equal(shiftIsoDay('2027-03-28', 1), '2027-03-29');
  assert.equal(shiftIsoDay('2027-01-01', -1), '2026-12-31');
  assert.equal(shiftIsoDay('2028-02-28', 1), '2028-02-29');
});

test('only the newest days are kept', () => {
  let kaza = EMPTY_FAST_KAZA;
  for (let index = 0; index < DAYS_KEPT + 5; index += 1) {
    kaza = setFastDay(kaza, shiftIsoDay('2020-01-01', index), false);
  }
  assert.equal(kaza.notFasted.length, DAYS_KEPT);
  assert.equal(kaza.notFasted[0], '2020-01-06');
});

test('data stored by the old counter keeps its count', () => {
  const counter = parseFastKaza({ owed: 3 });
  assert.deepEqual(counter, { notFasted: [], fasted: [], madeUp: [], earlier: 3 });
  const withDays = parseFastKaza({
    owed: 4,
    missedDays: ['2027-02-11', '2027-02-10'],
    fastedDays: ['2027-02-12'],
    years: { '2027-02-10': 1448 },
    madeUp: ['2027-04-05'],
  });
  assert.deepEqual(withDays, {
    notFasted: ['2027-02-10', '2027-02-11'],
    fasted: ['2027-02-12'],
    madeUp: ['2027-04-05'],
    earlier: 3,
  });
  assert.equal(owedFasts(withDays), 4);
  assert.equal(owedFasts(parseFastKaza({ owed: 3, missedDays: ['2027-02-10'] })), 3);
});

test('stored data is read defensively', () => {
  assert.deepEqual(parseFastKaza(null), EMPTY_FAST_KAZA);
  assert.deepEqual(parseFastKaza({ owed: -3, missedDays: 'x', years: 4, madeUp: [7] }), EMPTY_FAST_KAZA);
  assert.deepEqual(
    parseFastKaza({
      notFasted: ['2027-02-11', 5, 'bad', '2027-02-10', '2027-02-11'],
      fasted: ['2027-02-10', '2027-02-12'],
      madeUp: ['2027-04-05', '2027-04-05'],
      earlier: 4.7,
    }),
    {
      notFasted: ['2027-02-10', '2027-02-11'],
      fasted: ['2027-02-12'],
      madeUp: ['2027-04-05'],
      earlier: 4,
    },
  );
  assert.equal(parseFastKaza({ earlier: 5000 }).earlier, MAX_EARLIER_FASTS);
  assert.equal(parseFastKaza({ owed: 5000 }).earlier, MAX_EARLIER_FASTS);
});
