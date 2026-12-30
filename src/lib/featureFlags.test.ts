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
  assert.deepEqual([...FEATURE_FLAGS], ['duas', 'tasbih', 'mosque-donation', 'qibla-ar', 'prayer-tracker', 'adhan-sound-offer']);
});

test('flag result: not loaded or missing key means enabled, explicit off disables', () => {
  assert.equal(featureResultEnabled(undefined), true);
  assert.equal(featureResultEnabled({ enabled: true }), true);
  assert.equal(featureResultEnabled({ enabled: false }), false);
});

test('without the preview switch every opt-in flag stays off until PostHog says it is on', () => {
  assert.equal(optInResultEnabled(undefined, false), false);
  assert.equal(optInResultEnabled({ enabled: false }, false), false);
  assert.equal(optInResultEnabled({ enabled: true }, false), true);
  for (const flag of OPT_IN_FLAGS) {
    assert.equal(flagResultEnabled(flag, undefined, false), false);
    assert.equal(flagResultEnabled(flag, { enabled: false }, false), false);
    assert.equal(flagResultEnabled(flag, { enabled: true }, false), true);
  }
  assert.equal(flagResultEnabled('duas', undefined), true);
  assert.equal(flagResultEnabled('duas', { enabled: false }), false);
});

test('without the preview switch only an opt-in flag without an answer is pending', () => {
  for (const flag of OPT_IN_FLAGS) {
    assert.equal(flagPending(flag, undefined, false), true);
    assert.equal(flagPending(flag, { enabled: false }, false), false);
    assert.equal(flagPending(flag, { enabled: true }, false), false);
  }
  assert.equal(flagPending('tasbih', undefined), false);
});

test('the preview switch turns every opt-in flag on and nothing waits', () => {
  assert.equal(optInResultEnabled(undefined, true), true);
  assert.equal(optInResultEnabled({ enabled: false }, true), true);
  for (const flag of OPT_IN_FLAGS) {
    assert.equal(flagResultEnabled(flag, undefined, true), true);
    assert.equal(flagResultEnabled(flag, { enabled: false }, true), true);
    assert.equal(flagResultEnabled(flag, { enabled: true }, true), true);
    assert.equal(flagPending(flag, undefined, true), false);
  }
});

test('the preview switch leaves the ordinary flags alone', () => {
  assert.equal(flagResultEnabled('duas', undefined, true), true);
  assert.equal(flagResultEnabled('duas', { enabled: false }, true), false);
  assert.equal(flagPending('tasbih', undefined, true), false);
});
