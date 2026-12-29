import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  discoverFeatures,
  pickTip,
  TIP_GAP_MS,
  type DiscoverContext,
  type TipContext,
} from './discover.ts';

const ios: DiscoverContext = {
  platform: 'ios',
  nativeSurfaces: true,
  lockScreen: true,
  calculated: false,
  tracker: true,
  duas: true,
  tasbih: true,
};

const now = Date.UTC(2027, 0, 5);

const tip: TipContext = {
  available: discoverFeatures(ios),
  used: [],
  seen: [],
  lastTipAt: null,
  activeDays: 5,
  now,
};

test('iPhone lists Siri and no car row', () => {
  const ids = discoverFeatures(ios);
  assert.ok(ids.includes('voice'));
  assert.ok(!ids.includes('car'));
  assert.ok(ids.includes('watch'));
});

test('Android lists the car row and no Siri', () => {
  const ids = discoverFeatures({ ...ios, platform: 'android' });
  assert.ok(ids.includes('car'));
  assert.ok(!ids.includes('voice'));
});

test('Expo Go has no widget, lock screen, watch, Siri or car rows', () => {
  const ids = discoverFeatures({ ...ios, nativeSurfaces: false, lockScreen: false });
  assert.deepEqual(ids, ['tracker', 'fasting', 'jamat', 'jumuah', 'duas', 'tasbih', 'customize', 'travel']);
});

test('abroad there are no mosque rows', () => {
  const ids = discoverFeatures({ ...ios, calculated: true });
  assert.ok(!ids.includes('jamat'));
  assert.ok(!ids.includes('jumuah'));
});

test('features switched off by flag are not listed', () => {
  const ids = discoverFeatures({ ...ios, tracker: false, duas: false, tasbih: false });
  assert.ok(!ids.includes('tracker'));
  assert.ok(!ids.includes('duas'));
  assert.ok(!ids.includes('tasbih'));
});

test('first tip is the prayer tracker', () => {
  assert.equal(pickTip(tip), 'tracker');
});

test('a used feature gets no tip', () => {
  assert.equal(pickTip({ ...tip, used: ['tracker'] }), 'jamat');
  assert.equal(pickTip({ ...tip, used: ['tracker', 'jamat', 'customize', 'tasbih'] }), null);
});

test('a tip is shown once ever', () => {
  assert.equal(pickTip({ ...tip, seen: ['tracker'] }), 'jamat');
  assert.equal(pickTip({ ...tip, seen: ['tracker', 'jamat', 'customize', 'tasbih'] }), null);
});

test('a feature that is not available gets no tip', () => {
  assert.equal(pickTip({ ...tip, available: ['customize', 'tasbih'] }), 'customize');
});

test('only features in the tip list are picked', () => {
  assert.equal(pickTip({ ...tip, available: ['widgets', 'watch', 'duas'] }), null);
});

test('no tip on the first day', () => {
  assert.equal(pickTip({ ...tip, activeDays: 1 }), null);
});

test('tips are at least three days apart', () => {
  assert.equal(pickTip({ ...tip, seen: ['tracker'], lastTipAt: now - TIP_GAP_MS + 1 }), null);
  assert.equal(pickTip({ ...tip, seen: ['tracker'], lastTipAt: now - TIP_GAP_MS }), 'jamat');
});
