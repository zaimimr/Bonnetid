import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRTL, nativeSurfaceLanguage, resolveLanguage, setLanguage, t, tCount } from './i18n.ts';

test('first supported phone language wins', () => {
  assert.equal(resolveLanguage(['sv', 'ur-PK', 'en']), 'ur');
  assert.equal(resolveLanguage(['no']), 'nb');
  assert.equal(resolveLanguage(['nn-NO']), 'nb');
});

test('unsupported phone languages fall back to English', () => {
  assert.equal(resolveLanguage(['sv', null]), 'en');
});

test('t picks the active language and RTL follows it', () => {
  setLanguage('ar');
  assert.equal(t('common.duration.joiner'), ' و');
  assert.equal(tCount('common.duration.hours', 2), 'ساعتان');
  assert.equal(tCount('common.duration.hours', 5), '5 ساعات');
  assert.equal(tCount('common.duration.hours', 12), '12 ساعة');
  assert.equal(isRTL(), true);
  setLanguage('nb');
  assert.equal(isRTL(), false);
});

test('Turkish phones get Turkish with Turkish prayer names', () => {
  assert.equal(resolveLanguage(['tr-TR', 'en']), 'tr');
  setLanguage('tr');
  assert.equal(t('prayer.prayerLabels.duhr'), 'Öğle');
  assert.equal(t('prayer.jumuah'), 'Cuma');
  assert.equal(tCount('common.duration.hours', 1), '1 sa');
  assert.equal(tCount('tasbih.hits', 1), '1 sonuç');
  assert.equal(isRTL(), false);
  setLanguage('nb');
});

test('widgets and watch get English chrome when they have no strings for the app language', () => {
  assert.equal(nativeSurfaceLanguage('tr'), 'en');
  assert.equal(nativeSurfaceLanguage('ur'), 'ur');
  assert.equal(nativeSurfaceLanguage('nb'), 'nb');
});
