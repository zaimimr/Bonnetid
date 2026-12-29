import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DUAS,
  daytimeDuaCategory,
  duaCategoryForNow,
  duasIn,
  isDaytimeCategory,
  prayedRecently,
} from './duas.ts';

const base = {
  eid: false,
  sinceAdhanMs: null,
  jamatAfterAdhanMs: null,
  atMosque: false,
  activeSeason: null,
} as const;
const atMosque = { ...base, atMosque: true } as const;
const MINUTE = 60_000;

test('Eid wins over everything', () => {
  assert.equal(duaCategoryForNow({ ...atMosque, eid: true, sinceAdhanMs: MINUTE }), 'eid');
});

test('at a mosque: adhan duas until jamat, duas after prayer until 20 minutes past jamat, then wudu and mosque', () => {
  const jamat = { ...atMosque, jamatAfterAdhanMs: 15 * MINUTE };
  assert.equal(duaCategoryForNow({ ...jamat, sinceAdhanMs: 0 }), 'after-adhan');
  assert.equal(duaCategoryForNow({ ...jamat, sinceAdhanMs: 14 * MINUTE }), 'after-adhan');
  assert.equal(duaCategoryForNow({ ...jamat, sinceAdhanMs: 15 * MINUTE }), 'after-salah');
  assert.equal(duaCategoryForNow({ ...jamat, sinceAdhanMs: 34 * MINUTE }), 'after-salah');
  assert.equal(duaCategoryForNow({ ...jamat, sinceAdhanMs: 35 * MINUTE }), 'wudu-mosque');
  assert.equal(duaCategoryForNow({ ...atMosque, activeSeason: 'ramadan' }), 'wudu-mosque');
});

test('at a mosque without a jamat time, jamat is assumed 5 minutes after adhan', () => {
  assert.equal(duaCategoryForNow({ ...atMosque, sinceAdhanMs: 4 * MINUTE }), 'after-adhan');
  assert.equal(duaCategoryForNow({ ...atMosque, sinceAdhanMs: 5 * MINUTE }), 'after-salah');
  assert.equal(duaCategoryForNow({ ...atMosque, sinceAdhanMs: 24 * MINUTE }), 'after-salah');
  assert.equal(duaCategoryForNow({ ...atMosque, sinceAdhanMs: 25 * MINUTE }), 'wudu-mosque');
});

test('away from a mosque adhan time does not pick a category', () => {
  assert.equal(duaCategoryForNow({ ...base, sinceAdhanMs: 2 * MINUTE }), null);
  assert.equal(duaCategoryForNow({ ...base, sinceAdhanMs: 10 * MINUTE }), null);
});

test('an active season picks its category, otherwise nothing', () => {
  assert.equal(duaCategoryForNow({ ...base, activeSeason: 'ramadan' }), 'ramadan');
  assert.equal(duaCategoryForNow({ ...base, activeSeason: 'dhul-hijjah' }), 'hajj');
  assert.equal(duaCategoryForNow(base), null);
});

test('prayedRecently is true only for a prayed mark in the last ten minutes', () => {
  const at = 1_000 * MINUTE;
  const log = {
    '2026-10-04|duhr': { status: 'prayed' as const, at: at - 9 * MINUTE },
    '2026-10-04|fajr': { status: 'skipped' as const, at: at - MINUTE },
  };
  assert.equal(prayedRecently(log, at), true);
  assert.equal(prayedRecently(log, at + 2 * MINUTE), false);
  assert.equal(prayedRecently({ 'x|asr': { status: 'skipped', at } }, at), false);
  assert.equal(prayedRecently({ 'x|asr': { status: null, at } }, at), false);
  assert.equal(prayedRecently({}, at), false);
});

const day = (hours: Record<string, number>) =>
  Object.entries(hours).map(([name, hour]) => ({
    name,
    date: new Date(Date.UTC(2027, 0, 4, 0, hour * 60)),
  }));
const clock = (hour: number) => Date.UTC(2027, 0, 4, 0, hour * 60);

test('morning duas run from Fajr to Dhuhr, evening duas from Asr to Isha', () => {
  const schedule = day({ fajr: 6.5, fajr_endtime: 9, duhr: 12.5, asr: 13.75, maghrib: 15.5, isha: 18 });
  assert.equal(daytimeDuaCategory(schedule, clock(6.25)), null);
  assert.equal(daytimeDuaCategory(schedule, clock(6.5)), 'morning');
  assert.equal(daytimeDuaCategory(schedule, clock(10)), 'morning');
  assert.equal(daytimeDuaCategory(schedule, clock(12.5)), null);
  assert.equal(daytimeDuaCategory(schedule, clock(13.5)), null);
  assert.equal(daytimeDuaCategory(schedule, clock(13.75)), 'evening');
  assert.equal(daytimeDuaCategory(schedule, clock(16)), 'evening');
  assert.equal(daytimeDuaCategory(schedule, clock(18)), null);
});

test('an Isha after midnight keeps the evening duas up until then', () => {
  const schedule = day({ fajr: 2, duhr: 13.25, asr: 18, maghrib: 22.75, isha: 24.5 });
  assert.equal(daytimeDuaCategory(schedule, clock(23.9)), 'evening');
  assert.equal(daytimeDuaCategory(schedule, clock(24.5)), null);
});

test('without the prayer times no morning or evening duas are picked', () => {
  assert.equal(daytimeDuaCategory([], clock(8)), null);
  assert.equal(daytimeDuaCategory(day({ fajr: 6 }), clock(8)), null);
  assert.equal(daytimeDuaCategory(day({ asr: 14 }), clock(15)), null);
});

test('morning and evening collections are the only daytime categories and carry a source per dua', () => {
  assert.equal(isDaytimeCategory('morning'), true);
  assert.equal(isDaytimeCategory('evening'), true);
  assert.equal(isDaytimeCategory('after-salah'), false);
  for (const category of ['morning', 'evening'] as const) {
    const duas = duasIn(category);
    assert.equal(duas.length, 9);
    for (const dua of duas) {
      assert.ok(dua.id.endsWith(`-${category}`));
      assert.ok(dua.arabic && dua.transliteration && dua.meaning && dua.source);
    }
  }
  assert.equal(new Set(DUAS.map((dua) => dua.id)).size, DUAS.length);
});
