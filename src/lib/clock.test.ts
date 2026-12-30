import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayClock, displayClockRange, resolveClockStyle } from './clock.ts';
import { reminderBody } from './prayerReminders.ts';
import { formatLocalClock, formatZonedClock, osloWallClockToDate } from './time.ts';

test('automatic follows the device and an explicit choice wins over it', () => {
  assert.equal(resolveClockStyle('auto', true, true), '24');
  assert.equal(resolveClockStyle('auto', false, true), '12');
  assert.equal(resolveClockStyle('auto', null, true), '24');
  assert.equal(resolveClockStyle('auto', undefined, true), '24');
  assert.equal(resolveClockStyle('12', true, true), '12');
  assert.equal(resolveClockStyle('24', false, true), '24');
});

test('with the 12-hour flag off every clock is 24-hour whatever is stored or the phone uses', () => {
  assert.equal(resolveClockStyle('auto', false, false), '24');
  assert.equal(resolveClockStyle('auto', true, false), '24');
  assert.equal(resolveClockStyle('auto', undefined, false), '24');
  assert.equal(resolveClockStyle('12', false, false), '24');
  assert.equal(resolveClockStyle('12', true, false), '24');
  assert.equal(resolveClockStyle('24', false, false), '24');
});

test('24-hour style leaves the stored clock untouched', () => {
  assert.equal(displayClock('00:05', '24'), '00:05');
  assert.equal(displayClock('13:25', '24'), '13:25');
  assert.equal(displayClock('13:25', '24', false), '13:25');
});

test('12-hour style covers midnight, noon and both halves of the day', () => {
  assert.equal(displayClock('00:00', '12'), '12:00 AM');
  assert.equal(displayClock('00:35', '12'), '12:35 AM');
  assert.equal(displayClock('03:07', '12'), '3:07 AM');
  assert.equal(displayClock('11:59', '12'), '11:59 AM');
  assert.equal(displayClock('12:00', '12'), '12:00 PM');
  assert.equal(displayClock('13:25', '12'), '1:25 PM');
  assert.equal(displayClock('23:59', '12'), '11:59 PM');
});

test('dense tables drop the marker and never get wider than the 24-hour clock', () => {
  for (let hour = 0; hour < 24; hour++) {
    const stored = `${String(hour).padStart(2, '0')}:40`;
    const shown = displayClock(stored, '12', false);
    assert.match(shown, /^(1[0-2]|[1-9]):40$/);
    assert.ok(shown.length <= stored.length);
  }
});

test('missing and non-clock values pass through', () => {
  assert.equal(displayClock(null, '12'), '–');
  assert.equal(displayClock(undefined, '24'), '–');
  assert.equal(displayClock('–', '12'), '–');
  assert.equal(displayClock('etter Dhuhr', '12'), 'etter Dhuhr');
  assert.equal(displayClock('13:25:00', '12'), '13:25:00');
});

test('every hour of the device day reads the same in both styles', () => {
  const start = osloWallClockToDate('2027-02-08', '00:10').getTime();
  for (let step = 0; step < 48; step++) {
    const instant = new Date(start + step * 30 * 60_000);
    const stored = formatLocalClock(instant);
    assert.match(stored, /^\d{2}:\d{2}$/);
    const hours = instant.getHours();
    const minutes = String(instant.getMinutes()).padStart(2, '0');
    const expected = `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
    assert.equal(displayClock(stored, '12'), expected);
    assert.equal(displayClock(stored, '24'), stored);
  }
});

test('a named zone keeps its own clock whatever the device zone is', () => {
  const winter = new Date('2027-02-08T12:25:00Z');
  assert.equal(displayClock(formatZonedClock(winter, 'Asia/Karachi'), '12'), '5:25 PM');
  assert.equal(displayClock(formatZonedClock(winter, 'America/New_York'), '12'), '7:25 AM');
  const overMidnight = new Date('2027-02-08T19:05:00Z');
  assert.equal(displayClock(formatZonedClock(overMidnight, 'Asia/Karachi'), '12'), '12:05 AM');
});

test('the hour skipped and the hour repeated by daylight saving still format', () => {
  const beforeSpring = osloWallClockToDate('2027-03-28', '01:30');
  const afterSpring = osloWallClockToDate('2027-03-28', '03:30');
  assert.equal(afterSpring.getTime() - beforeSpring.getTime(), 60 * 60_000);
  for (const instant of [beforeSpring, afterSpring, osloWallClockToDate('2026-10-25', '02:30')]) {
    const stored = formatLocalClock(instant);
    assert.match(displayClock(stored, '12'), /^(1[0-2]|[1-9]):\d{2} (AM|PM)$/);
  }
});

test('the end reminder text follows the clock style', () => {
  const reminder = {
    isoDate: '2027-02-08',
    prayer: 'duhr' as const,
    label: 'Dhuhr',
    fireAt: new Date('2027-02-08T12:00:00Z'),
    endLabel: 'Asr',
    endClock: '14:42',
  };
  assert.ok(reminderBody(reminder).includes('14:42'));
  assert.ok(reminderBody(reminder, '24').includes('14:42'));
  const twelve = reminderBody(reminder, '12');
  assert.ok(twelve.includes('2:42 PM'));
  assert.ok(!twelve.includes('14:42'));
});

test('a range names the half of the day once, and on both ends when it crosses noon or midnight', () => {
  assert.deepEqual(displayClockRange('06:16', '06:38', '12'), ['6:16', '6:38 AM']);
  assert.deepEqual(displayClockRange('18:16', '18:35', '12'), ['6:16', '6:35 PM']);
  assert.deepEqual(displayClockRange('11:58', '12:08', '12'), ['11:58 AM', '12:08 PM']);
  assert.deepEqual(displayClockRange('23:50', '00:10', '12'), ['11:50 PM', '12:10 AM']);
  assert.deepEqual(displayClockRange('11:58', '12:08', '24'), ['11:58', '12:08']);
  assert.deepEqual(displayClockRange('11:58', null, '12'), ['11:58 AM', '–']);
});
