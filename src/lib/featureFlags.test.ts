import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FEATURE_FLAGS,
  featureResultEnabled,
  flagEnabled,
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

test('opt-in flag: off unless PostHog returns true', () => {
  assert.equal(optInResultEnabled(undefined), false);
  assert.equal(optInResultEnabled({ enabled: false }), false);
  assert.equal(optInResultEnabled({ enabled: true }), true);
});

test('zakat and inheritance are opt-in, the older flags stay on by default', () => {
  assert.equal(flagResultEnabled('zakat', undefined), false);
  assert.equal(flagResultEnabled('zakat', { enabled: true }), true);
  assert.equal(flagResultEnabled('inheritance', undefined), false);
  assert.equal(flagResultEnabled('inheritance', { enabled: false }), false);
  assert.equal(flagResultEnabled('inheritance', { enabled: true }), true);
  assert.equal(flagResultEnabled('duas', undefined), true);
  assert.equal(flagResultEnabled('duas', { enabled: false }), false);
});
