import assert from 'node:assert/strict';
import test from 'node:test';
import { glyphSize, nameColumnWidth, nowBadgeFits } from './prayerCardLayout.ts';

const NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

test('the name column is what the fixed columns and gaps leave', () => {
  const twentyFourHour = nameColumnWidth({
    rowWidth: 325,
    rowPadding: 12,
    gap: 12,
    fixedWidths: [20, 64, 64],
  });
  const twelveHour = nameColumnWidth({
    rowWidth: 325,
    rowPadding: 8,
    gap: 8,
    fixedWidths: [20, 76, 76],
  });
  assert.equal(twentyFourHour, 117);
  assert.equal(twelveHour, 113);
  assert.equal(nameColumnWidth({ rowWidth: 100, rowPadding: 12, gap: 12, fixedWidths: [64, 64] }), 0);
});

test('without a bell column the now badge fits beside Maghrib on a 375 pt phone with jamat on', () => {
  const withBell = nameColumnWidth({
    rowWidth: 325,
    rowPadding: 12,
    gap: 12,
    fixedWidths: [20, 18, 64, 64],
  });
  const withoutBell = nameColumnWidth({
    rowWidth: 325,
    rowPadding: 12,
    gap: 12,
    fixedWidths: [20, 64, 64],
  });
  assert.equal(withBell, 87);
  assert.equal(withoutBell, 117);
  assert.equal(nowBadgeFits(withBell, NAMES, 'Nå', 1), false);
  assert.equal(nowBadgeFits(withoutBell, NAMES, 'Nå', 1), true);
});

test('the now badge sits beside the name only when the longest name leaves room', () => {
  assert.equal(nowBadgeFits(107, NAMES, 'Nå', 1), true);
  assert.equal(nowBadgeFits(107, NAMES, 'Nå', 1.2), false);
  assert.equal(nowBadgeFits(89, NAMES, 'Nå', 1), false);
  assert.equal(nowBadgeFits(250, NAMES, 'Nå', 1.6), true);
  assert.equal(nowBadgeFits(0, NAMES, 'Nå', 1), false);
});

test('glyphs grow with the text up to a cap', () => {
  assert.equal(glyphSize(20, 1), 20);
  assert.equal(glyphSize(20, 0.8), 20);
  assert.equal(glyphSize(20, 1.35), 27);
  assert.equal(glyphSize(20, 1.6), 28);
  assert.equal(glyphSize(18, 1.6), 25);
});
