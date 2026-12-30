import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DAYS_KEPT,
  EMPTY_FAST_KAZA,
  MAX_EARLIER_FASTS,
  applyExemptDays,
  dayAndMonth,
  earlierLeft,
  fastAnswer,
  fastingCard,
  foldEarlierRamadans,
  madeUpDays,
  owedFasts,
  parseFastKaza,
  ramadanFastDays,
  recentDays,
  recentRamadanYear,
  recordMadeUp,
  removeMadeUp,
  setFastDay,
  shiftIsoDay,
  stepEarlier,
  toggleFastDay,
  weekdayIndex,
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
const AFTER_1448 = '2027-06-01';

function assertLedger(kaza: FastKaza, days: RamadanDay[] = RAMADAN_1448) {
  const cells = ramadanFastDays(kaza, days, AFTER_1448).filter((day) => day.state === 'notFasted');
  assert.equal(owedFasts(kaza), cells.length + earlierLeft(kaza));
}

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

test('the headline is always the not fasted cells plus the earlier years shown', () => {
  let kaza = EMPTY_FAST_KAZA;
  const steps: ((current: FastKaza) => FastKaza)[] = [
    (current) => notFasted(current, '2027-02-20', '2027-02-10', '2027-03-01'),
    (current) => stepEarlier(current, 1),
    (current) => recordMadeUp(current, '2027-04-01'),
    (current) => recordMadeUp(current, '2027-04-02'),
    (current) => toggleFastDay(current, '2027-02-10'),
    (current) => recordMadeUp(current, '2027-04-03'),
    (current) => recordMadeUp(current, '2027-04-04'),
    (current) => stepEarlier(current, 1),
    (current) => removeMadeUp(current, '2027-04-01'),
    (current) => toggleFastDay(current, '2027-03-01'),
    (current) => toggleFastDay(current, '2027-02-20'),
    (current) => stepEarlier(current, -1),
    (current) => toggleFastDay(current, '2027-02-25'),
  ];
  for (const step of steps) {
    kaza = step(kaza);
    assertLedger(kaza);
  }
});

test('days made up pay off the oldest day not fasted first, then earlier years', () => {
  let kaza = notFasted(EMPTY_FAST_KAZA, '2027-02-20', '2027-02-10', '2027-03-01');
  kaza = stepEarlier(kaza, 1);
  assert.equal(owedFasts(kaza), 4);
  kaza = recordMadeUp(kaza, '2027-04-01');
  assert.deepEqual(madeUpDays(kaza), ['2027-02-10']);
  assert.equal(earlierLeft(kaza), 1);
  assert.equal(owedFasts(kaza), 3);
  kaza = recordMadeUp(recordMadeUp(kaza, '2027-04-02'), '2027-04-03');
  assert.deepEqual(madeUpDays(kaza), ['2027-02-10', '2027-02-20', '2027-03-01']);
  assert.equal(earlierLeft(kaza), 1);
  kaza = recordMadeUp(kaza, '2027-04-04');
  assert.equal(earlierLeft(kaza), 0);
  assert.equal(owedFasts(kaza), 0);
  assert.equal(owedFasts(removeMadeUp(kaza, '2027-04-02')), 1);
  assert.equal(earlierLeft(removeMadeUp(kaza, '2027-04-02')), 1);
});

test('a made up day is recorded once and only while something is owed', () => {
  assert.equal(recordMadeUp(EMPTY_FAST_KAZA, '2027-04-05'), EMPTY_FAST_KAZA);
  const owed = stepEarlier(EMPTY_FAST_KAZA, 1);
  const once = recordMadeUp(owed, '2027-04-05');
  assert.deepEqual(once.madeUp, ['2027-04-05']);
  assert.equal(recordMadeUp(once, '2027-04-05'), once);
  assert.equal(recordMadeUp(once, '2027-04-06'), once);
  assert.equal(removeMadeUp(once, '2027-04-09'), once);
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
  assert.equal(dayAndMonth(days[20].isoDate, 'nb'), '28.2');
  assert.equal(dayAndMonth(days[21].isoDate, 'nb'), '1.3');
  assert.equal(dayAndMonth(days[21].isoDate, 'ar'), '1/3');
  assert.equal(weekdayIndex(days[0].isoDate), 0);
  assert.equal(weekdayIndex(days[6].isoDate), 6);
});

test('a 29 day Ramadan ends a day earlier and the count follows the grid', () => {
  const kaza = notFasted(EMPTY_FAST_KAZA, '2026-02-18', '2026-03-18');
  const days = ramadanFastDays(kaza, RAMADAN_1447, '2026-12-29');
  assert.equal(days.length, 29);
  assert.equal(days[28].isoDate, '2026-03-18');
  assert.equal(weekdayIndex(days[0].isoDate), 2);
  assert.equal(days.filter((day) => day.state === 'notFasted').length, owedFasts(kaza));
  assert.equal(days.some((day) => day.state === 'upcoming'), false);
  assertLedger(kaza, RAMADAN_1447);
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
  assertLedger(kaza);
});

test('the earlier years stepper moves the number it shows by one', () => {
  assert.equal(stepEarlier(EMPTY_FAST_KAZA, -1), EMPTY_FAST_KAZA);
  let kaza = stepEarlier(stepEarlier(EMPTY_FAST_KAZA, 1), 1);
  assert.equal(earlierLeft(kaza), 2);
  kaza = recordMadeUp(kaza, '2027-04-05');
  assert.equal(earlierLeft(kaza), 1);
  assert.equal(earlierLeft(stepEarlier(kaza, 1)), 2);
  kaza = stepEarlier(kaza, -1);
  assert.equal(earlierLeft(kaza), 0);
  assert.equal(stepEarlier(kaza, -1), kaza);
  const surplus = toggleFastDay(recordMadeUp(notFasted(EMPTY_FAST_KAZA, '2027-02-10'), '2027-04-05'), '2027-02-10');
  assert.equal(earlierLeft(surplus), 0);
  assert.equal(earlierLeft(stepEarlier(surplus, 1)), 1);
  assert.equal(owedFasts(stepEarlier(surplus, 1)), 1);
  assert.equal(stepEarlier({ ...EMPTY_FAST_KAZA, earlier: MAX_EARLIER_FASTS }, 1).earlier, MAX_EARLIER_FASTS);
});

test('days not fasted in an earlier Ramadan move to earlier years when a new Ramadan starts', () => {
  let kaza = notFasted(EMPTY_FAST_KAZA, '2026-02-20', '2026-03-01', '2027-02-09');
  kaza = recordMadeUp(stepEarlier(kaza, 1), '2026-05-01');
  const owed = owedFasts(kaza);
  const folded = foldEarlierRamadans(kaza, RAMADAN_1448[0].isoDate);
  assert.deepEqual(folded.notFasted, ['2027-02-09']);
  assert.equal(folded.earlier, 3);
  assert.equal(owedFasts(folded), owed);
  assertLedger(folded);
  assert.equal(foldEarlierRamadans(folded, RAMADAN_1448[0].isoDate), folded);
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

test('the most recent Ramadan is this hijri year from Ramadan on, otherwise last year', () => {
  assert.equal(recentRamadanYear({ year: 1448, month: 7 }), 1447);
  assert.equal(recentRamadanYear({ year: 1448, month: 9 }), 1448);
  assert.equal(recentRamadanYear({ year: 1448, month: 12 }), 1448);
  assert.equal(recentRamadanYear({ year: 1449, month: 1 }), 1448);
});

test('the days offered for a made up fast run back from today and skip recorded days', () => {
  const kaza = recordMadeUp(stepEarlier(stepEarlier(EMPTY_FAST_KAZA, 1), 1), '2027-02-28');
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

test('outside Ramadan the home card shows only while days are owed or an undo is pending', () => {
  const none = { isRamadan: false, days: [] };
  assert.deepEqual(fastingCard(EMPTY_FAST_KAZA, none, '2027-04-10'), { kind: 'hidden' });

  const owing: FastKaza = { ...EMPTY_FAST_KAZA, earlier: 3 };
  assert.deepEqual(fastingCard(owing, none, '2027-04-10'), {
    kind: 'owed',
    owed: 3,
    canMakeUpToday: true,
    madeUpToday: false,
  });

  const today = recordMadeUp(owing, '2027-04-10');
  assert.deepEqual(fastingCard(today, none, '2027-04-10'), {
    kind: 'owed',
    owed: 2,
    canMakeUpToday: false,
    madeUpToday: true,
  });
  assert.deepEqual(fastingCard(today, none, '2027-04-11'), {
    kind: 'owed',
    owed: 2,
    canMakeUpToday: true,
    madeUpToday: false,
  });

  const last = recordMadeUp({ ...EMPTY_FAST_KAZA, earlier: 1 }, '2027-04-10');
  assert.deepEqual(fastingCard(last, none, '2027-04-10'), {
    kind: 'owed',
    owed: 0,
    canMakeUpToday: false,
    madeUpToday: true,
  });
  assert.deepEqual(fastingCard(last, none, '2027-04-11'), { kind: 'hidden' });
});

test('during Ramadan the home card asks about today and counts the days fasted so far', () => {
  const days = ramadan('2027-02-08', 30);
  const todayIso = '2027-02-12';
  const card = (kaza: FastKaza) =>
    fastingCard(kaza, { isRamadan: true, days: ramadanFastDays(kaza, days, todayIso) }, todayIso);

  assert.deepEqual(card(EMPTY_FAST_KAZA), { kind: 'ramadan', answer: null, fasted: 4, owed: 0 });

  const missed = setFastDay(EMPTY_FAST_KAZA, '2027-02-09', false);
  assert.deepEqual(card(missed), { kind: 'ramadan', answer: null, fasted: 3, owed: 1 });

  const yes = setFastDay(missed, todayIso, true);
  assert.deepEqual(card(yes), { kind: 'ramadan', answer: 'fasted', fasted: 4, owed: 1 });

  const no = setFastDay(missed, todayIso, false);
  assert.deepEqual(card(no), { kind: 'ramadan', answer: 'notFasted', fasted: 3, owed: 2 });
});
