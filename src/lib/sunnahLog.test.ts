import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseSunnahLog,
  pruneSunnahLog,
  sunnahMarked,
  toggleSunnah,
  type SunnahLog,
} from './sunnahLog.ts';

test('toggling marks a prayer for that day only', () => {
  const log = toggleSunnah({}, '2027-01-10', 'witr');
  assert.equal(sunnahMarked(log, '2027-01-10', 'witr'), true);
  assert.equal(sunnahMarked(log, '2027-01-10', 'duha'), false);
  assert.equal(sunnahMarked(log, '2027-01-11', 'witr'), false);
});

test('toggling twice removes the mark and the empty day', () => {
  const marked = toggleSunnah({}, '2027-01-10', 'duha');
  assert.deepEqual(toggleSunnah(marked, '2027-01-10', 'duha'), {});
});

test('marks are kept in a fixed order whatever the tap order', () => {
  let log: SunnahLog = {};
  log = toggleSunnah(log, '2027-01-10', 'tahajjud');
  log = toggleSunnah(log, '2027-01-10', 'fajrSunnah');
  log = toggleSunnah(log, '2027-01-10', 'witr');
  assert.deepEqual(log['2027-01-10'], ['fajrSunnah', 'witr', 'tahajjud']);
});

test('toggling does not change the log it was given', () => {
  const log: SunnahLog = { '2027-01-10': ['duha'] };
  toggleSunnah(log, '2027-01-10', 'witr');
  toggleSunnah(log, '2027-01-10', 'duha');
  assert.deepEqual(log, { '2027-01-10': ['duha'] });
});

test('a day key that is not an ISO date is ignored', () => {
  assert.deepEqual(toggleSunnah({}, '10-01-2027', 'witr'), {});
});

test('parsing drops unknown prayers, duplicates, bad keys and empty days', () => {
  const parsed = parseSunnahLog({
    '2027-01-10': ['witr', 'witr', 'ishraq', 'duha', 3],
    '2027-01-11': [],
    '2027-01-12': 'witr',
    'not-a-date': ['witr'],
  });
  assert.deepEqual(parsed, { '2027-01-10': ['duha', 'witr'] });
});

test('parsing anything that is not an object gives an empty log', () => {
  assert.deepEqual(parseSunnahLog(null), {});
  assert.deepEqual(parseSunnahLog('x'), {});
  assert.deepEqual(parseSunnahLog([['witr']]), {});
});

test('pruning keeps the retention window and drops older days', () => {
  const now = new Date('2027-03-01T12:00:00');
  const log: SunnahLog = {
    '2027-02-28': ['witr'],
    '2027-01-05': ['duha'],
    '2026-12-20': ['tahajjud'],
  };
  assert.deepEqual(pruneSunnahLog(log, now), {
    '2027-02-28': ['witr'],
    '2027-01-05': ['duha'],
  });
  assert.deepEqual(pruneSunnahLog(log, now, 7), { '2027-02-28': ['witr'] });
});
