import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  homeCityIso,
  observeCity,
  planVisitDays,
  visitCutoffIso,
  type CityDays,
} from './homeCity.ts';

const BAERUM = 'NO3201';
const DRAMMEN = 'NO3301';

function seen(entries: [string, string][]): CityDays {
  return entries.reduce<CityDays>((days, [date, iso]) => observeCity(days, date, iso), {});
}

test('the first city seen is home', () => {
  assert.equal(homeCityIso({}), null);
  assert.equal(homeCityIso(seen([['2026-12-19', BAERUM]])), BAERUM);
});

test('a day trip does not move home', () => {
  const days = seen([
    ['2026-12-16', BAERUM],
    ['2026-12-17', BAERUM],
    ['2026-12-18', DRAMMEN],
  ]);
  assert.equal(homeCityIso(days), BAERUM);
});

test('a long weekend away does not move home', () => {
  const days = seen([
    ['2026-12-10', BAERUM],
    ['2026-12-11', BAERUM],
    ['2026-12-12', BAERUM],
    ['2026-12-13', BAERUM],
    ['2026-12-18', DRAMMEN],
    ['2026-12-19', DRAMMEN],
    ['2026-12-20', DRAMMEN],
  ]);
  assert.equal(homeCityIso(days), BAERUM);
});

test('home moves once the new city has as many days as the old one', () => {
  const days = seen([
    ['2026-12-10', BAERUM],
    ['2026-12-11', BAERUM],
    ['2026-12-12', DRAMMEN],
    ['2026-12-13', DRAMMEN],
  ]);
  assert.equal(homeCityIso(days), DRAMMEN);
});

test('the last city seen on a day is the one that counts', () => {
  const days = seen([
    ['2026-12-19', DRAMMEN],
    ['2026-12-19', BAERUM],
  ]);
  assert.deepEqual(days, { '2026-12-19': BAERUM });
});

test('only the latest 14 observed days are kept', () => {
  let days: CityDays = {};
  for (let day = 1; day <= 20; day += 1) {
    days = observeCity(days, `2026-12-${String(day).padStart(2, '0')}`, BAERUM);
  }
  assert.equal(Object.keys(days).length, 14);
  assert.equal(Object.keys(days).sort()[0], '2026-12-07');
});

test('the visit lasts until the end of tomorrow, across a month and year change', () => {
  assert.equal(visitCutoffIso('2026-12-19'), '2026-12-20');
  assert.equal(visitCutoffIso('2026-12-31'), '2027-01-01');
});

test('days after tomorrow use the home city, earlier days the visited one', () => {
  const visit = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'].map((isoDate) => ({
    isoDate,
    city: DRAMMEN,
  }));
  const home = visit.map((day) => ({ ...day, city: BAERUM }));
  const planned = planVisitDays(visit, home, '2026-12-19');
  assert.deepEqual(
    planned.map((entry) => entry.day.city),
    [DRAMMEN, DRAMMEN, BAERUM, BAERUM],
  );
  assert.deepEqual(
    planned.map((entry) => entry.home),
    [false, false, true, true],
  );
});

test('a day the home city has no data for keeps the visited times', () => {
  const visit = [{ isoDate: '2026-12-25', city: DRAMMEN }];
  const planned = planVisitDays(visit, [], '2026-12-19');
  assert.deepEqual(planned, [{ day: visit[0], home: false }]);
});
