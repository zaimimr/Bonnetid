import type { SavedLocation } from './settings.ts';
import type { CalculationMethodKey } from '../lib/calculationMethods.ts';

type LocationSettings = {
  location: SavedLocation | null;
  homeLocation: SavedLocation | null;
  calculationMethod: CalculationMethodKey | null;
};

function countryChanged(previous: SavedLocation | null, next: SavedLocation): boolean {
  if (next.mode !== 'calculated') return false;
  return (previous?.countryCode ?? null) !== (next.countryCode ?? null);
}

export function withLocation(
  state: LocationSettings,
  location: SavedLocation,
): Partial<LocationSettings> {
  const homeLocation = location.mode === 'norway' ? location : state.homeLocation;
  const calculationMethod = countryChanged(state.location, location)
    ? null
    : state.calculationMethod;
  return { location, homeLocation, calculationMethod };
}
