import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withLocation } from './settingsLocation.ts';
import type { SavedLocation } from './settings.ts';

const oslo: SavedLocation = { iso: 'NO0301', name: 'Oslo', lat: 59.9, lon: 10.7, mode: 'norway' };
const drammen: SavedLocation = { iso: 'NO3301', name: 'Drammen', lat: 59.7, lon: 10.2, mode: 'norway' };
const abroad = (countryCode: string): SavedLocation => ({
  iso: 'LOCAL',
  name: countryCode,
  lat: 41,
  lon: 29,
  mode: 'calculated',
  countryCode,
});

const chosen = {
  location: oslo,
  homeLocation: oslo,
  asrMethod: 'shadow_2x',
  calculationMethod: null,
} as const;

test('the Asr choice survives a trip to another city and back', () => {
  const away = { ...chosen, ...withLocation(chosen, drammen) };
  assert.equal(away.asrMethod, 'shadow_2x');
  const back = { ...away, ...withLocation(away, oslo) };
  assert.equal(back.asrMethod, 'shadow_2x');
});

test('the Asr choice survives a trip abroad', () => {
  const away = { ...chosen, ...withLocation(chosen, abroad('TR')) };
  assert.equal(away.asrMethod, 'shadow_2x');
  assert.equal(away.homeLocation, oslo);
});

test('the calculation method is cleared only when the country changes', () => {
  const turkey = { ...chosen, location: abroad('TR'), calculationMethod: 'turkey' } as const;
  assert.equal(withLocation(turkey, abroad('TR')).calculationMethod, 'turkey');
  assert.equal(withLocation(turkey, abroad('SA')).calculationMethod, null);
});
