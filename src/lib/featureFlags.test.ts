import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FEATURE_FLAGS,
  featureResultEnabled,
  flagEnabled,
  flagPending,
  OPT_IN_FLAGS,
  flagResultEnabled,
  optInResultEnabled,
} from './featureFlags.ts';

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

test('every opt-in flag stays off until PostHog says it is on', () => {
  assert.equal(optInResultEnabled(undefined), false);
  assert.equal(optInResultEnabled({ enabled: false }), false);
  assert.equal(optInResultEnabled({ enabled: true }), true);
  for (const flag of OPT_IN_FLAGS) {
    assert.equal(flagResultEnabled(flag, undefined), false);
    assert.equal(flagResultEnabled(flag, { enabled: false }), false);
    assert.equal(flagResultEnabled(flag, { enabled: true }), true);
  }
  assert.equal(flagResultEnabled('duas', undefined), true);
  assert.equal(flagResultEnabled('duas', { enabled: false }), false);
});

test('only an opt-in flag without an answer is pending', () => {
  for (const flag of OPT_IN_FLAGS) {
    assert.equal(flagPending(flag, undefined), true);
    assert.equal(flagPending(flag, { enabled: false }), false);
    assert.equal(flagPending(flag, { enabled: true }), false);
  }
  assert.equal(flagPending('tasbih', undefined), false);
});
