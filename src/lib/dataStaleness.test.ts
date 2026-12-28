import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clockChangedSince, isJamatStale, isJummahStale, shownMosqueTimesStale } from './dataStaleness.ts';

const DECEMBER = new Date('2026-12-28T12:00:00Z');
const AFTER_SPRING = new Date('2027-03-28T01:00:00Z');
const BEFORE_SPRING = new Date('2027-03-28T00:59:00Z');

const period = {
  start_date: '2026-01-01',
  updated_at: '2026-03-27T10:00:00+00:00',
  fajr: '06:30',
  duhr: null,
  asr: null,
  maghrib: null,
  isha: null,
};

test('a clock change counts from the instant it happens', () => {
  assert.equal(clockChangedSince(new Date('2026-10-25T00:59:00Z'), new Date('2026-10-25T01:00:00Z')), true);
  assert.equal(clockChangedSince(new Date('2026-10-25T01:00:00Z'), DECEMBER), false);
  assert.equal(clockChangedSince(new Date('2026-10-26T08:00:00Z'), BEFORE_SPRING), false);
  assert.equal(clockChangedSince(new Date('2026-10-26T08:00:00Z'), AFTER_SPRING), true);
  assert.equal(clockChangedSince(new Date('invalid'), DECEMBER), false);
});

test('Jumuah rows saved in March are stale in December', () => {
  const rows = [{ updated_at: '2026-03-27T10:00:00+00:00' }, { updated_at: '2026-03-27T10:05:00+00:00' }];
  assert.equal(isJummahStale(rows, null, DECEMBER), true);
});

test('one Jumuah row updated after the clock change keeps the set fresh', () => {
  const rows = [{ updated_at: '2026-03-27T10:00:00+00:00' }, { updated_at: '2026-11-02T09:00:00+00:00' }];
  assert.equal(isJummahStale(rows, null, DECEMBER), false);
  assert.equal(isJummahStale(rows, null, AFTER_SPRING), true);
});

test('Jumuah without a known update time is not flagged', () => {
  assert.equal(isJummahStale([], null, DECEMBER), false);
  assert.equal(isJummahStale([{ updated_at: null }, {}], null, DECEMBER), false);
  assert.equal(isJummahStale([{ updated_at: 'not a date' }], null, DECEMBER), false);
});

test('Jumuah that belongs to a period starting after the clock change is fresh', () => {
  const rows = [{ updated_at: '2026-09-01T10:00:00+00:00' }];
  const winter = { ...period, start_date: '2026-10-25', updated_at: '2026-09-01T10:00:00+00:00' };
  assert.equal(isJummahStale(rows, { ...winter, jummah: rows }, DECEMBER), false);
  assert.equal(isJummahStale(rows, { ...winter, jummah: [] }, DECEMBER), true);
});

test('a jamat period with fixed times goes stale at the next clock change', () => {
  assert.equal(isJamatStale(period, DECEMBER), true);
  assert.equal(isJamatStale({ ...period, updated_at: '2026-11-02T09:00:00+00:00' }, DECEMBER), false);
  assert.equal(isJamatStale({ ...period, updated_at: '2026-11-02T09:00:00+00:00' }, AFTER_SPRING), true);
});

test('a jamat period entered ahead for the new clock is fresh', () => {
  const winter = { ...period, start_date: '2026-10-25', updated_at: '2026-09-01T10:00:00+00:00' };
  assert.equal(isJamatStale(winter, DECEMBER), false);
  assert.equal(isJamatStale({ ...winter, start_date: '2026-10-24' }, DECEMBER), true);
});

test('offset-only periods follow the adhan and are never flagged', () => {
  assert.equal(isJamatStale({ ...period, fajr: null }, DECEMBER), false);
});

test('no period or no dates means no flag', () => {
  assert.equal(isJamatStale(null, DECEMBER), false);
  assert.equal(isJamatStale({ ...period, start_date: null, updated_at: null }, DECEMBER), false);
});

test('the flag follows what is shown: the jamat column and the Jumuah rows separately', () => {
  const freshRows = [{ updated_at: '2026-11-02T09:00:00+00:00' }];
  const staleRows = [{ updated_at: '2026-03-27T10:00:00+00:00' }];
  assert.deepEqual(shownMosqueTimesStale({ jamat: period, hasJamatTimes: true, jummah: freshRows }, DECEMBER), {
    jamat: true,
    jummah: false,
  });
  assert.deepEqual(shownMosqueTimesStale({ jamat: period, hasJamatTimes: false, jummah: staleRows }, DECEMBER), {
    jamat: false,
    jummah: true,
  });
  assert.deepEqual(shownMosqueTimesStale({ jamat: null, hasJamatTimes: false, jummah: [] }, DECEMBER), {
    jamat: false,
    jummah: false,
  });
});
