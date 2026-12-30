import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adhanOfferEligible, isFirstSession, type AdhanOfferState } from './adhanOffer.ts';

const eligible: AdhanOfferState = {
  firstSession: false,
  notificationsEnabled: true,
  sound: 'default',
  offerSeen: false,
  pickerUsed: false,
};

test('offer shows on a later session with notifications on and the system sound', () => {
  assert.equal(adhanOfferEligible(eligible), true);
});

test('no offer on the first session after install or update', () => {
  assert.equal(adhanOfferEligible({ ...eligible, firstSession: true }), false);
});

test('no offer when the sound is already an adhan', () => {
  assert.equal(adhanOfferEligible({ ...eligible, sound: 'adhan' }), false);
  assert.equal(adhanOfferEligible({ ...eligible, sound: 'adhan_kort' }), false);
});

test('no offer when notifications are off', () => {
  assert.equal(adhanOfferEligible({ ...eligible, notificationsEnabled: false }), false);
});

test('no offer when it was shown before', () => {
  assert.equal(adhanOfferEligible({ ...eligible, offerSeen: true }), false);
});

test('no offer when the sound picker was used before', () => {
  assert.equal(adhanOfferEligible({ ...eligible, pickerUsed: true }), false);
});

test('first session is a fresh install or a new version', () => {
  assert.equal(isFirstSession(null, '2.0.0'), true);
  assert.equal(isFirstSession('1.13.0', '2.0.0'), true);
  assert.equal(isFirstSession('2.0.0', '2.0.0'), false);
});
