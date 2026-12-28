import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mosqueDisplayName, savedMosqueWithFreshName } from './mosqueName.ts';

test('a real org_name2 wins over the registered name', () => {
  assert.equal(mosqueDisplayName(' Drammen Moske ', 'DRAMMEN MOSKE', '971307315'), 'Drammen Moske');
});

test('"string" and blank org_name2 fall back to reg_navn', () => {
  for (const orgName of ['string', 'String', ' STRING ', '', '   ', null, undefined]) {
    assert.equal(mosqueDisplayName(orgName, 'DRAMMEN MOSKE', '971307315'), 'DRAMMEN MOSKE');
  }
});

test('a name that only contains the word string is kept', () => {
  assert.equal(mosqueDisplayName('String Quartet Masjid', 'X', '1'), 'String Quartet Masjid');
});

test('the org number is the last resort', () => {
  assert.equal(mosqueDisplayName('string', null, '971307315'), '971307315');
  assert.equal(mosqueDisplayName(null, '  ', '971307315'), '971307315');
  assert.equal(mosqueDisplayName('', 'string', '971307315'), '971307315');
});

test('a saved mosque picks up the corrected name', () => {
  const saved = { orgNr: '971307315', name: 'string' };
  assert.deepEqual(
    savedMosqueWithFreshName(saved, { org_nr: '971307315', name: 'DRAMMEN MOSKE' }),
    { orgNr: '971307315', name: 'DRAMMEN MOSKE' },
  );
});

test('a saved mosque is left alone when nothing changed or the data is for another mosque', () => {
  const saved = { orgNr: '971307315', name: 'DRAMMEN MOSKE' };
  assert.equal(savedMosqueWithFreshName(saved, { org_nr: '971307315', name: 'DRAMMEN MOSKE' }), null);
  assert.equal(savedMosqueWithFreshName(saved, { org_nr: '1', name: 'Other' }), null);
  assert.equal(savedMosqueWithFreshName(saved, { org_nr: '971307315', name: '' }), null);
  assert.equal(savedMosqueWithFreshName(saved, undefined), null);
  assert.equal(savedMosqueWithFreshName(null, { org_nr: '1', name: 'Other' }), null);
});
