import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bellMode, nextBellMode, prayerSoundKey } from './prayerBell.ts';

test('a prayer without its own choice follows the sound chosen in settings', () => {
  assert.equal(bellMode(true, true, 'default', undefined), 'sound');
  assert.equal(bellMode(true, true, 'adhan', undefined), 'adhan');
  assert.equal(bellMode(true, true, 'adhan_kort', undefined), 'adhan');
});

test('a prayer with its own choice shows that choice', () => {
  assert.equal(bellMode(true, true, 'default', 'adhan'), 'adhan');
  assert.equal(bellMode(true, true, 'adhan', 'sound'), 'sound');
});

test('a prayer that is off, or notifications off, is silent whatever the sound', () => {
  assert.equal(bellMode(true, false, 'adhan', 'adhan'), 'silent');
  assert.equal(bellMode(false, true, 'adhan', 'adhan'), 'silent');
});

test('the bell cycles adhan, sound, silent and back', () => {
  assert.equal(nextBellMode('adhan'), 'sound');
  assert.equal(nextBellMode('sound'), 'silent');
  assert.equal(nextBellMode('silent'), 'adhan');
});

test('plain sound always uses the default notification sound', () => {
  assert.equal(prayerSoundKey('adhan', 'sound'), 'default');
  assert.equal(prayerSoundKey('default', undefined), 'default');
});

test('adhan keeps the adhan picked in settings and falls back to the standard one', () => {
  assert.equal(prayerSoundKey('adhan_kort', 'adhan'), 'adhan_kort');
  assert.equal(prayerSoundKey('adhan_kort', undefined), 'adhan_kort');
  assert.equal(prayerSoundKey('adhan', undefined), 'adhan');
  assert.equal(prayerSoundKey('default', 'adhan'), 'adhan');
});
