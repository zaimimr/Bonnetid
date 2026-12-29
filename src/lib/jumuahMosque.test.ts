import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Mosque, MosqueJamat } from '../api/types.ts';
import { separateJumuahMosque } from './jumuahMosque.ts';
import { jamatTimesForDate, jumuahForDate, mosqueJamatForDate } from './prayerSchedule.ts';
import { osloTimeToLocalClock } from './time.ts';

function period(mosque: string, start: string, end: string, jummah: string[]): MosqueJamat {
  return {
    mosque,
    start_date: start,
    end_date: end,
    fajr: '06:30',
    duhr: '13:30',
    asr: null,
    maghrib: null,
    isha: null,
    fajr_offset: null,
    duhr_offset: null,
    asr_offset: null,
    maghrib_offset: null,
    isha_offset: null,
    jummah: jummah.map((time, id) => ({ id, mosque, jummah: time })),
  } as MosqueJamat;
}

const FRIDAY = '2026-10-30';
const dailyPeriod = period('1', '2026-10-25', '2026-10-31', ['13:00']);
const daily = { jamat: dailyPeriod, jummah: dailyPeriod.jummah ?? [] };
const oldWeek = period('2', '2026-10-16', '2026-10-24', ['14:30']);
const thisWeek = period('2', '2026-10-25', '2026-10-31', ['14:00', '15:00']);
const cachedOther = { jamat: oldWeek, jummah: oldWeek.jummah } as unknown as Mosque;

const al = { orgNr: '1', name: 'Al-Noor' };
const rabita = { orgNr: '2', name: 'Rabita' };

test('no separate Jumuah mosque when it is empty, the same, or there is no daily mosque', () => {
  assert.equal(separateJumuahMosque(al, null), null);
  assert.equal(separateJumuahMosque(al, { ...al }), null);
  assert.equal(separateJumuahMosque(null, rabita), null);
  assert.equal(separateJumuahMosque(al, rabita), rabita);
});

test('Jumuah follows the daily mosque when no second mosque is set', () => {
  assert.equal(jumuahForDate(daily, null, FRIDAY), daily);
});

test('Jumuah comes from the second mosque, resolved for the date', () => {
  const resolved = jumuahForDate(daily, { mosque: cachedOther, periods: [oldWeek, thisWeek] }, FRIDAY);
  assert.deepEqual(resolved.jummah.map((entry) => entry.jummah), ['14:00', '15:00']);
  assert.equal(resolved.jamat, thisWeek);
  assert.deepEqual(
    resolved,
    mosqueJamatForDate(cachedOther, [oldWeek, thisWeek], FRIDAY),
  );
});

test('the daily Jumuah is not shown while the second mosque is still loading', () => {
  const resolved = jumuahForDate(daily, { mosque: undefined, periods: undefined }, FRIDAY);
  assert.deepEqual(resolved, { jamat: null, jummah: [] });
});

test('Friday Dhuhr jamat is the second mosque Jumuah, other prayers stay with the daily mosque', () => {
  const { jummah } = jumuahForDate(daily, { mosque: cachedOther, periods: [thisWeek] }, FRIDAY);
  const times = jamatTimesForDate(daily.jamat, FRIDAY, {}, jummah);
  assert.equal(times.duhr, osloTimeToLocalClock(FRIDAY, '14:00'));
  assert.equal(times.fajr, osloTimeToLocalClock(FRIDAY, '06:30'));
});
