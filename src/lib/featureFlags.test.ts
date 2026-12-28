import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEATURE_FLAGS, OPT_IN_FLAGS, featureEnabled, featureResultEnabled, flagEnabled, flagPending } from './featureFlags.ts';

test('unknown flag value means enabled', () => {
  assert.equal(flagEnabled(undefined), true);
});

test('explicit false disables', () => {
  assert.equal(flagEnabled(false), false);
});

test('true and variant strings enable', () => {
  assert.equal(flagEnabled(true), true);
  assert.equal(flagEnabled('control'), true);
});

test('flag list matches PostHog keys', () => {
  assert.deepEqual([...FEATURE_FLAGS], ['duas', 'tasbih', 'mosque-donation', 'qibla-ar', 'prayer-tracker']);
});

test('flag result: not loaded or missing key means enabled, explicit off disables', () => {
  assert.equal(featureResultEnabled(undefined), true);
  assert.equal(featureResultEnabled({ enabled: true }), true);
  assert.equal(featureResultEnabled({ enabled: false }), false);
});

test('opt-in flags stay off until PostHog answers true', () => {
  assert.deepEqual([...OPT_IN_FLAGS], ['halal-scanner']);
  assert.equal(featureEnabled('halal-scanner', undefined), false);
  assert.equal(featureEnabled('halal-scanner', { enabled: false }), false);
  assert.equal(featureEnabled('halal-scanner', { enabled: true }), true);
});

test('ordinary flags keep their default on', () => {
  assert.equal(featureEnabled('duas', undefined), true);
  assert.equal(featureEnabled('duas', { enabled: false }), false);
});

test('only an opt-in flag without an answer is pending', () => {
  assert.equal(flagPending('halal-scanner', undefined), true);
  assert.equal(flagPending('halal-scanner', { enabled: false }), false);
  assert.equal(flagPending('halal-scanner', { enabled: true }), false);
  assert.equal(flagPending('tasbih', undefined), false);
});
