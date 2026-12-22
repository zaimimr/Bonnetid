import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bytesFromBase64, parseFlatBinaryPlist } from './binaryPlist.ts';

const OLD_APP_PREFS =
  'YnBsaXN0MDDZAQIDBAUGBwgJCgsMCwsLCw0OVm1vc3F1ZVRmYWpyWGxvY2F0aW9uVWRodWhyU2FzcldtYWdocmliVGlzaGFaZmlyc3RUaW1lc1RhdXRvWTk4OTEzODk1MhACEL4JEAAIGyInMDY6QkdSV2FjZWYAAAAAAAABAQAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAaA==';

test('reads the preferences file the old IRN iOS app left behind', () => {
  assert.deepEqual(parseFlatBinaryPlist(bytesFromBase64(OLD_APP_PREFS)), {
    mosque: '989138952',
    fajr: 2,
    location: 190,
    dhuhr: 2,
    asr: 2,
    maghrib: 2,
    isha: 2,
    firstTimes: true,
    auto: 0,
  });
});

test('anything that is not a binary plist gives null', () => {
  assert.equal(parseFlatBinaryPlist(new Uint8Array(64)), null);
  assert.equal(parseFlatBinaryPlist(new TextEncoder().encode('<?xml version="1.0"?><plist></plist>')), null);
  assert.equal(parseFlatBinaryPlist(bytesFromBase64(OLD_APP_PREFS).subarray(0, 60)), null);
});
