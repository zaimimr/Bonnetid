import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HijriDay } from '../api/types.ts';
import { setLanguage } from './i18n.ts';
import {
  preferSpecialDays,
  specialDayKey,
  specialDayTitle,
  specialDaysFrom,
  type SpecialDayDefinition,
} from './specialDayReminders.ts';

function row(gregorian_date: string, hijri_date: string): HijriDay {
  return { gregorian_date, hijri_date } as HijriDay;
}

const definitions: SpecialDayDefinition[] = [
  { month: 1, day: 1, title: 'Islamsk nyttår' },
  { month: 7, day: 27, title: 'Shab-e-Miraj', night: true },
];

const rows = [
  row('2027-01-05', '1448-7-27'),
  row('2027-01-04', '1448-7-26'),
  row('2027-06-06', '1449-1-1'),
  row('2027-06-06', '1449-1-1'),
  row('2027-03-10', '1448-10-1'),
  row('2027-05-16', '1448-12-10'),
  row('2027-06-15', '1449-1-10'),
  row('2027-01-06', 'broken'),
];

test('picks only the listed days, once each, in date order', () => {
  assert.deepEqual(specialDaysFrom(rows, definitions, '2026-12-28'), [
    { isoDate: '2027-01-05', name: 'Shab-e-Miraj', night: true },
    { isoDate: '2027-06-06', name: 'Islamsk nyttår', night: false },
  ]);
});

test('Eid, Ashura and other unlisted days never get a reminder', () => {
  const dates = specialDaysFrom(rows, definitions, '2026-12-28').map((day) => day.isoDate);
  assert.equal(dates.includes('2027-03-10'), false);
  assert.equal(dates.includes('2027-05-16'), false);
  assert.equal(dates.includes('2027-06-15'), false);
});

test('a day is dropped once its evening before has passed', () => {
  const onTheEve = specialDaysFrom(rows, definitions, '2027-01-04').map((day) => day.isoDate);
  assert.deepEqual(onTheEve, ['2027-01-05', '2027-06-06']);
  const onTheDay = specialDaysFrom(rows, definitions, '2027-01-05').map((day) => day.isoDate);
  assert.deepEqual(onTheDay, ['2027-06-06']);
});

test('no definitions or no rows gives nothing', () => {
  assert.deepEqual(specialDaysFrom(rows, [], '2026-12-28'), []);
  assert.deepEqual(specialDaysFrom([], definitions, '2026-12-28'), []);
});

test('title is the name and tomorrow, or tonight for a night', () => {
  setLanguage('nb');
  assert.equal(
    specialDayTitle({ isoDate: '2027-06-06', name: 'Islamsk nyttår', night: false }),
    'Islamsk nyttår i morgen',
  );
  assert.equal(
    specialDayTitle({ isoDate: '2027-01-05', name: 'Shab-e-Miraj', night: true }),
    'I natt: Shab-e-Miraj',
  );
  setLanguage('en');
  assert.equal(
    specialDayTitle({ isoDate: '2027-06-06', name: 'Islamic New Year', night: false }),
    'Islamic New Year tomorrow',
  );
  setLanguage('nb');
});

test('the key differs from the plain date, so a suhoor reminder for the same day survives', () => {
  assert.notEqual(specialDayKey('2027-03-06'), '2027-03-06');
  assert.equal(specialDayKey('2027-03-06'), specialDayKey('2027-03-06'));
});

test('a special day replaces another evening reminder for the same date and keeps the rest', () => {
  const others = [
    { isoDate: '2027-01-24', label: 'white' },
    { isoDate: '2027-01-25', label: 'monday' },
  ];
  const special = [{ isoDate: '2027-01-24', label: 'barat' }];
  assert.deepEqual(preferSpecialDays(others, special), [
    { isoDate: '2027-01-24', label: 'barat' },
    { isoDate: '2027-01-25', label: 'monday' },
  ]);
  assert.deepEqual(preferSpecialDays(others, []), others);
});
