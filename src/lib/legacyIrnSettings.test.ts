import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LegacyIrnSettings } from '../../modules/prayer-widget/index.ts';
import { findLegacyLocation, findLegacyMosque, legacyIosPrefill, legacyPrefill } from './legacyIrnSettings.ts';

const base: LegacyIrnSettings = {
  locationIso: 'NO0301',
  mosqueOrgNr: '971234567',
  asrMethod: 'shadow_2x',
  adhan: { fajr: 'adhan', duhr: 'adhan', asr: 'adhan', maghrib: 'adhan', isha: 'adhan' },
};

const withAdhan = (adhan: Partial<LegacyIrnSettings['adhan']>): LegacyIrnSettings => ({
  ...base,
  adhan: { ...base.adhan, ...adhan },
});

const allOff = withAdhan({ fajr: 'off', duhr: 'off', asr: 'off', maghrib: 'off', isha: 'off' });
const allBeep = withAdhan({ fajr: 'beep', duhr: 'beep', asr: 'beep', maghrib: 'beep', isha: 'beep' });

test('every prayer on with adhan turns notifications on with the adhan sound', () => {
  const prefill = legacyPrefill(base);
  assert.equal(prefill.notificationsEnabled, true);
  assert.deepEqual(prefill.notificationPrayers, { fajr: true, duhr: true, asr: true, maghrib: true, isha: true });
  assert.equal(prefill.notificationSound, 'adhan');
});

test('off prayers are off, adhan and beep prayers are on', () => {
  const prefill = legacyPrefill(withAdhan({ fajr: 'off', duhr: 'beep', isha: 'off' }));
  assert.equal(prefill.notificationsEnabled, true);
  assert.deepEqual(prefill.notificationPrayers, { fajr: false, duhr: true, asr: true, maghrib: true, isha: false });
});

test('each prayer keeps its own adhan or plain sound from the old app', () => {
  const prefill = legacyPrefill(withAdhan({ fajr: 'off', duhr: 'beep', isha: 'off' }));
  assert.deepEqual(prefill.notificationPrayerSounds, { duhr: 'sound', asr: 'adhan', maghrib: 'adhan' });
});

test('one prayer on is enough to turn notifications on', () => {
  const prefill = legacyPrefill({ ...allOff, adhan: { ...allOff.adhan, maghrib: 'beep' } });
  assert.equal(prefill.notificationsEnabled, true);
  assert.deepEqual(prefill.notificationPrayers, { fajr: false, duhr: false, asr: false, maghrib: true, isha: false });
});

test('all prayers off turns notifications off and leaves prayers and sound untouched', () => {
  const prefill = legacyPrefill(allOff);
  assert.equal(prefill.notificationsEnabled, false);
  assert.equal(prefill.notificationPrayers, null);
  assert.equal(prefill.notificationSound, null);
});

test('beep everywhere maps to the system sound', () => {
  assert.equal(legacyPrefill(allBeep).notificationSound, 'default');
});

test('beep only on the prayers that are on still maps to the system sound', () => {
  assert.equal(legacyPrefill(withAdhan({ fajr: 'off', duhr: 'beep', asr: 'beep', maghrib: 'off', isha: 'beep' })).notificationSound, 'default');
});

test('any adhan prayer wins over beep', () => {
  assert.equal(legacyPrefill({ ...allBeep, adhan: { ...allBeep.adhan, isha: 'adhan' } }).notificationSound, 'adhan');
});

test('asr method, location and mosque pass through', () => {
  const prefill = legacyPrefill(base);
  assert.equal(prefill.asrMethod, 'shadow_2x');
  assert.equal(prefill.locationIso, 'NO0301');
  assert.equal(prefill.mosqueOrgNr, '971234567');
  assert.equal(legacyPrefill({ ...base, asrMethod: 'shadow_1x' }).asrMethod, 'shadow_1x');
});

test('findLegacyLocation matches on iso and falls back to null', () => {
  const locations = [
    { iso: 'NO0301', name: 'Oslo' },
    { iso: 'NO3201', name: 'Bærum' },
  ];
  assert.deepEqual(findLegacyLocation(locations, 'NO3201'), { iso: 'NO3201', name: 'Bærum' });
  assert.equal(findLegacyLocation(locations, 'NO9999'), null);
  assert.equal(findLegacyLocation(locations, null), null);
  assert.equal(findLegacyLocation(undefined, 'NO0301'), null);
});

test('findLegacyMosque returns a saved mosque or null', () => {
  const mosques = [
    { org_nr: '971234567', name: 'Moské A' },
    { org_nr: '987654321', name: 'Moské B' },
  ];
  assert.deepEqual(findLegacyMosque(mosques, '987654321'), { orgNr: '987654321', name: 'Moské B' });
  assert.equal(findLegacyMosque(mosques, '000000000'), null);
  assert.equal(findLegacyMosque(mosques, null), null);
  assert.equal(findLegacyMosque(undefined, '971234567'), null);
});

const iosPrefs = { mosque: '989138952', fajr: 2, location: 190, dhuhr: 2, asr: 2, maghrib: 2, isha: 2, auto: 0 };

test('the old iOS app preferences give city, mosque and the prayers with a reminder', () => {
  assert.deepEqual(legacyIosPrefill({ ...iosPrefs, fajr: 0, isha: 0 }), {
    locationIso: 'NO3907',
    mosqueOrgNr: '989138952',
    asrMethod: 'irn',
    notificationsEnabled: true,
    notificationPrayers: { fajr: false, duhr: true, asr: true, maghrib: true, isha: false },
    notificationSound: null,
    notificationPrayerSounds: {},
  });
});

test('old iOS preferences with every reminder off and no mosque or known city', () => {
  const prefill = legacyIosPrefill({ fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, location: 99999, mosque: '' });
  assert.equal(prefill.notificationsEnabled, false);
  assert.equal(prefill.notificationPrayers, null);
  assert.equal(prefill.locationIso, null);
  assert.equal(prefill.mosqueOrgNr, null);
});
