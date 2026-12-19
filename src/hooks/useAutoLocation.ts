import { useEffect, useRef } from 'react';
import { fetchKommuneIso } from '@/api/kartverket';
import { useLocations } from '@/api/queries';
import type { ApiLocation } from '@/api/types';
import { currentPosition, useSharedPosition } from '@/hooks/useTravelDetection';
import { distanceKm } from '@/lib/geo';
import type { Coords } from '@/lib/travelMode';
import { nearestLocation } from './useNearestLocation';
import { track, trackError } from '@/lib/telemetry';
import { isCoveredByLocationData, isInsideNorwayBounds } from '@/lib/travelMode';
import { useSettings, type SavedLocation } from '@/store/settings';
import { requestLocationPermission } from '@/lib/locationPermission';
import { useHomeCityStore } from '@/store/homeCity';

function observeHome(location: SavedLocation) {
  useHomeCityStore.getState().observe(location);
}

export function isInsideNorway(latitude: number, longitude: number): boolean {
  return isInsideNorwayBounds(latitude, longitude);
}

export function toSavedLocation(location: ApiLocation): SavedLocation {
  return {
    iso: location.iso,
    name: location.name,
    lat: location.lat,
    lon: location.lon,
    mode: 'norway',
  };
}

export async function detectNearestLocation(
  locations: ApiLocation[],
  askForAccuracy = false,
): Promise<SavedLocation | null> {
  const { status } = await requestLocationPermission();
  if (status !== 'granted') return null;
  const position = await currentPosition(askForAccuracy);
  return locationAt(locations, position.coords.latitude, position.coords.longitude);
}

type Detection = { location: SavedLocation | null; kommuneAnswered: boolean };

async function detectAt(
  locations: ApiLocation[],
  latitude: number,
  longitude: number,
): Promise<Detection> {
  if (!isInsideNorway(latitude, longitude)) return { location: null, kommuneAnswered: true };

  const kommuneIso = await fetchKommuneIso(latitude, longitude);
  const kommuneAnswered = kommuneIso != null;
  const byKommune = kommuneIso
    ? (locations.find((location) => location.iso === kommuneIso) ?? null)
    : null;
  if (byKommune) return { location: toSavedLocation(byKommune), kommuneAnswered };

  if (!isCoveredByLocationData(locations, latitude, longitude)) {
    return { location: null, kommuneAnswered };
  }
  const nearest = nearestLocation(locations, latitude, longitude);
  return { location: nearest ? toSavedLocation(nearest) : null, kommuneAnswered };
}

export async function locationAt(
  locations: ApiLocation[],
  latitude: number,
  longitude: number,
): Promise<SavedLocation | null> {
  return (await detectAt(locations, latitude, longitude)).location;
}

const REDETECT_DISTANCE_KM = 1;

export function useAutoLocation() {
  const { data: locations } = useLocations();
  const setLocation = useSettings((state) => state.setLocation);
  const mode = useSettings((state) => state.location)?.mode;
  const onboardingDone = useSettings((state) => state.onboardingDone);
  const { coords, forcedAt } = useSharedPosition();
  const detectedAt = useRef<Coords | null>(null);
  const handledForce = useRef(0);
  const latestRequest = useRef(0);

  useEffect(() => {
    if (!locations || !coords || !onboardingDone || mode === 'calculated') return;
    const forced = forcedAt !== handledForce.current;
    const last = detectedAt.current;
    if (
      !forced &&
      last &&
      distanceKm(last.lat, last.lon, coords.lat, coords.lon) < REDETECT_DISTANCE_KM
    ) {
      const current = useSettings.getState().location;
      if (current) observeHome(current);
      return;
    }
    handledForce.current = forcedAt;
    detectedAt.current = coords;
    latestRequest.current += 1;
    const request = latestRequest.current;

    detectAt(locations, coords.lat, coords.lon)
      .then(({ location: detected, kommuneAnswered }) => {
        if (request !== latestRequest.current) return;
        if (!detected || !kommuneAnswered) detectedAt.current = null;
        if (!detected) return;
        observeHome(detected);
        if (detected.iso === useSettings.getState().location?.iso) return;
        setLocation(detected);
        track('location_detected', { iso: detected.iso, source: forced ? 'refresh' : 'auto' });
      })
      .catch((error) => {
        if (request !== latestRequest.current) return;
        detectedAt.current = null;
        trackError(error, 'auto-location');
      });
  }, [coords, forcedAt, locations, mode, onboardingDone, setLocation]);
}
