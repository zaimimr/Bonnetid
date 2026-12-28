import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrayerShareText, prayerToShare } from './prayerShare.ts';
import type { PrayerEntry } from './prayerSchedule.ts';

const STORE_URL = 'https://apps.apple.com/app/id1615293231';

function entry(name: PrayerEntry['name'], label: string, day: number, time: string): PrayerEntry {
  const [hours, minutes] = time.split(':').map(Number);
  return {
    name,
    label,
    time,
    date: new Date(2026, 11, day, hours, minutes),
    isPrayer: true,
    end: null,
  };
}

const dhuhr = entry('duhr', 'Dhuhr', 28, '12:19');
const asr = entry('asr', 'Asr', 28, '13:20');
const isha = entry('isha', 'Isha', 28, '17:45');
const fajrTomorrow = entry('fajr', 'Fajr', 29, '06:41');
const today = [dhuhr, asr, isha];

test('the prayer in progress is shared with its jamat while the jamat is still ahead', () => {
  const shared = prayerToShare(
    { next: asr, current: dhuhr, isTomorrow: false },
    today,
    { duhr: '13:00', asr: '14:00' },
    new Date(2026, 11, 28, 12, 30),
  );
  assert.deepEqual(shared, { entry: dhuhr, tomorrow: false, jamatTime: '13:00', jumuah: false });
});

test('a jamat that has already been held is left out', () => {
  const shared = prayerToShare(
    { next: asr, current: dhuhr, isTomorrow: false },
    today,
    { duhr: '13:00' },
    new Date(2026, 11, 28, 13, 5),
  );
  assert.equal(shared.jamatTime, null);
});

test('the next prayer is shared when no prayer is in progress', () => {
  const shared = prayerToShare(
    { next: asr, current: null, isTomorrow: false },
    today,
    { asr: '14:00' },
    new Date(2026, 11, 28, 13, 10),
  );
  assert.deepEqual(shared, { entry: asr, tomorrow: false, jamatTime: '14:00', jumuah: false });
});

test("tomorrow's first prayer never borrows today's jamat", () => {
  const shared = prayerToShare(
    { next: fajrTomorrow, current: null, isTomorrow: true },
    today,
    { fajr: '07:00' },
    new Date(2026, 11, 28, 23, 50),
  );
  assert.deepEqual(shared, {
    entry: fajrTomorrow,
    tomorrow: true,
    jamatTime: null,
    jumuah: false,
  });
});

test("after midnight the next prayer is shared, not last night's Isha", () => {
  const lastNight = entry('isha', 'Isha', 27, '17:44');
  const fajr = entry('fajr', 'Fajr', 28, '06:41');
  const shared = prayerToShare(
    { next: fajr, current: lastNight, isTomorrow: false },
    [fajr, ...today],
    { fajr: '07:00', isha: '19:00' },
    new Date(2026, 11, 28, 0, 30),
  );
  assert.deepEqual(shared, { entry: fajr, tomorrow: false, jamatTime: '07:00', jumuah: false });
});

test('a jamat that falls after midnight on the device clock still counts as ahead', () => {
  const late = entry('isha', 'Isha', 28, '23:50');
  const shared = prayerToShare(
    { next: late, current: null, isTomorrow: false },
    [late],
    { isha: '00:10' },
    new Date(2026, 11, 28, 23, 55),
  );
  assert.equal(shared.jamatTime, '00:10');
});

test('the Friday jamat for Dhuhr is marked as Jumuah', () => {
  const shared = prayerToShare(
    { next: asr, current: dhuhr, isTomorrow: false },
    today,
    { duhr: '13:00', asr: '14:00' },
    new Date(2026, 11, 28, 12, 30),
    '13:00',
  );
  assert.equal(shared.jumuah, true);
});

test('another prayer on Friday is not marked as Jumuah', () => {
  const shared = prayerToShare(
    { next: asr, current: null, isTomorrow: false },
    today,
    { duhr: '13:00', asr: '13:00' },
    new Date(2026, 11, 28, 12, 30),
    '13:00',
  );
  assert.equal(shared.jumuah, false);
});

test('a Dhuhr jamat that is not the Jumuah slot stays Jamaat', () => {
  const shared = prayerToShare(
    { next: asr, current: dhuhr, isTomorrow: false },
    today,
    { duhr: '13:00' },
    new Date(2026, 11, 28, 12, 30),
    '13:30',
  );
  assert.equal(shared.jumuah, false);
});

test('text names the prayer, time, city and store link', () => {
  const text = buildPrayerShareText({
    shared: { entry: asr, tomorrow: false, jamatTime: null, jumuah: false },
    place: 'Oslo',
    mosqueName: null,
    clockStyle: '24',
    storeUrl: STORE_URL,
  });
  assert.equal(text, `Asr er kl. 13:20 i Oslo.\n${STORE_URL}`);
});

test('text adds the mosque and its jamat time when there is one', () => {
  const text = buildPrayerShareText({
    shared: { entry: dhuhr, tomorrow: false, jamatTime: '13:00', jumuah: false },
    place: 'Oslo',
    mosqueName: 'Central Jamaat',
    clockStyle: '24',
    storeUrl: STORE_URL,
  });
  assert.equal(
    text,
    `Dhuhr er kl. 12:19 i Oslo.\nJamaat i Central Jamaat kl. 13:00.\n${STORE_URL}`,
  );
});

test('a jamat time without a mosque name is not printed', () => {
  const text = buildPrayerShareText({
    shared: { entry: dhuhr, tomorrow: false, jamatTime: '13:00', jumuah: false },
    place: 'Oslo',
    mosqueName: null,
    clockStyle: '24',
    storeUrl: STORE_URL,
  });
  assert.equal(text, `Dhuhr er kl. 12:19 i Oslo.\n${STORE_URL}`);
});

test('text says tomorrow and follows the 12-hour clock', () => {
  const text = buildPrayerShareText({
    shared: { entry: fajrTomorrow, tomorrow: true, jamatTime: null, jumuah: false },
    place: 'Bergen',
    mosqueName: 'Central Jamaat',
    clockStyle: '12',
    storeUrl: STORE_URL,
  });
  assert.equal(text, `Fajr er kl. 6:41 AM i morgen i Bergen.\n${STORE_URL}`);
});

test('text says Jumuah for the Friday jamat', () => {
  const text = buildPrayerShareText({
    shared: { entry: dhuhr, tomorrow: false, jamatTime: '13:00', jumuah: true },
    place: 'Oslo',
    mosqueName: 'Central Jamaat',
    clockStyle: '24',
    storeUrl: STORE_URL,
  });
  assert.equal(
    text,
    `Dhuhr er kl. 12:19 i Oslo.\nJumuah i Central Jamaat kl. 13:00.\n${STORE_URL}`,
  );
});
