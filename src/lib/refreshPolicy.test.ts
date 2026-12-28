import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkOverdue,
  deferredCheckAt,
  firstCheckAt,
  fullRefreshAllowed,
  latestUpdatedAt,
  nextCheckAt,
  quietWindowEnd,
} from './refreshPolicy.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const maghrib = Date.parse('2027-02-20T16:30:00Z');

test('quiet window covers 45 minutes before to 15 minutes after an adhan', () => {
  assert.equal(quietWindowEnd(maghrib - 46 * MINUTE, [maghrib]), null);
  assert.equal(quietWindowEnd(maghrib - 45 * MINUTE, [maghrib]), maghrib + 15 * MINUTE);
  assert.equal(quietWindowEnd(maghrib, [maghrib]), maghrib + 15 * MINUTE);
  assert.equal(quietWindowEnd(maghrib + 14 * MINUTE, [maghrib]), maghrib + 15 * MINUTE);
  assert.equal(quietWindowEnd(maghrib + 15 * MINUTE, [maghrib]), null);
});

test('overlapping quiet windows end after the last one', () => {
  const asr = maghrib - 50 * MINUTE;
  assert.equal(quietWindowEnd(asr, [maghrib, asr]), maghrib + 15 * MINUTE);
});

test('no adhan times means no quiet window', () => {
  assert.equal(quietWindowEnd(maghrib, []), null);
});

test('checks are spread between 3 and 6 hours', () => {
  assert.equal(nextCheckAt(0, 0), 3 * HOUR);
  assert.equal(nextCheckAt(0, 0.5), 4.5 * HOUR);
  assert.ok(nextCheckAt(0, 0.999) < 6 * HOUR);
});

test('the first check lands anywhere in the next 6 hours', () => {
  assert.equal(firstCheckAt(1000, 0), 1000);
  assert.ok(firstCheckAt(0, 0.999) < 6 * HOUR);
});

test('a deferred check lands 1 to 15 minutes after the quiet window', () => {
  assert.equal(deferredCheckAt(maghrib, 0), maghrib + MINUTE);
  assert.ok(deferredCheckAt(maghrib, 0.999) < maghrib + 15 * MINUTE);
});

test('latest updated_at ignores empty values and compares instants', () => {
  assert.equal(latestUpdatedAt(undefined), null);
  assert.equal(latestUpdatedAt([{ updated_at: null }, {}]), null);
  assert.equal(
    latestUpdatedAt([
      { updated_at: '2026-12-04T16:52:57.959+00:00' },
      { updated_at: '2026-12-19T15:46:49.704+00:00' },
      { updated_at: '2026-12-19T16:46:33.196+02:00' },
    ]),
    '2026-12-19T15:46:49.704+00:00',
  );
});

test('a full refresh is allowed once per 30 seconds', () => {
  assert.equal(fullRefreshAllowed(29_999, 0), false);
  assert.equal(fullRefreshAllowed(30_000, 0), true);
});

test('a check is overdue once the longest automatic interval has passed', () => {
  assert.equal(checkOverdue(6 * HOUR, 0), false);
  assert.equal(checkOverdue(6 * HOUR + 1, 0), true);
});
