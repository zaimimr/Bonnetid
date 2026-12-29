import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrateSettings } from './settingsMigration.ts';

test('fills new fields for an upgrading user', () => {
  const out = migrateSettings({ onboardingDone: true, reviewRequested: false }, '1.8.0');
  assert.deepEqual(out.activeDays, []);
  assert.equal(out.reviewRequestedAt, null);
  assert.equal(out.analyticsEnabled, true);
  assert.equal(out.lastSeenWhatsNew, '1.8.0');
  assert.deepEqual(out.seenSurveys, []);
  assert.equal(out.supportTicketId, null);
});

test('earlier review request becomes a dated request with unknown version', () => {
  const before = Date.now();
  const out = migrateSettings({ onboardingDone: true, reviewRequested: true }, '1.8.0');
  assert.ok((out.reviewRequestedAt as number) >= before);
  assert.equal(out.reviewRequestedVersion, null);
});

test('keeps values that already exist', () => {
  const out = migrateSettings({ analyticsEnabled: false, lastSeenWhatsNew: '1.9.0', activeDays: ['2026-10-01'] }, '1.8.0');
  assert.equal(out.analyticsEnabled, false);
  assert.equal(out.lastSeenWhatsNew, '1.9.0');
  assert.deepEqual(out.activeDays, ['2026-10-01']);
});

test('someone who chose the 2x shadow Asr becomes Hanafi, everyone else has no school yet', () => {
  assert.equal(migrateSettings({ asrMethod: 'shadow_2x' }, '1.8.0').madhhab, 'hanafi');
  assert.equal(migrateSettings({ asrMethod: 'shadow_1x' }, '1.8.0').madhhab, null);
  assert.equal(migrateSettings({ asrMethod: 'irn' }, '1.8.0').madhhab, null);
  assert.equal(migrateSettings({ asrMethod: null }, '1.8.0').madhhab, null);
  assert.equal(migrateSettings({}, '1.8.0').madhhab, null);
});

test('adding the school leaves the Asr method as it was', () => {
  for (const asrMethod of ['irn', 'shadow_1x', 'shadow_2x', 'wusta', null]) {
    assert.equal(migrateSettings({ asrMethod }, '1.8.0').asrMethod, asrMethod);
  }
  assert.equal('asrMethod' in migrateSettings({}, '1.8.0'), false);
});

test('a school that is already chosen is kept', () => {
  assert.equal(migrateSettings({ asrMethod: 'shadow_2x', madhhab: 'maliki' }, '1.8.0').madhhab, 'maliki');
  assert.equal(migrateSettings({ asrMethod: 'shadow_2x', madhhab: null }, '1.8.0').madhhab, null);
});
