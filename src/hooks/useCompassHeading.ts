import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { DeviceMotion } from 'expo-sensors';
import {
  headingDelta,
  headingFromOrientation,
  magneticDeclination,
  normalizeHeading,
  smoothHeading,
} from '@/lib/compassHeading';
import { requestLocationPermission } from '@/lib/locationPermission';

export type CompassState = {
  heading: number | null;
  accuracy: number | null;
  permissionDenied: boolean;
  screenAligned: boolean;
};

const MOTION_INTERVAL_MS = 50;
const MOTION_SMOOTHING = 0.25;
const HEADING_SMOOTHING = 0.35;
const MIN_CHANGE_DEGREES = 1;

const INITIAL: CompassState = {
  heading: null,
  accuracy: null,
  permissionDenied: false,
  screenAligned: false,
};

let current: CompassState = INITIAL;
const listeners = new Set<() => void>();
let stopSource: (() => void) | null = null;

function emit(next: CompassState) {
  current = next;
  listeners.forEach((listener) => listener());
}

function startSource(): () => void {
  let cancelled = false;
  let headingSubscription: Location.LocationSubscription | null = null;
  let motionSubscription: { remove: () => void } | null = null;
  let declination = 0;
  let accuracy: number | null = null;
  let fused: number | null = null;
  let motionDriven = false;

  const publish = (heading: number) => {
    const previous = current.heading;
    if (
      previous != null &&
      accuracy === current.accuracy &&
      Math.abs(headingDelta(previous, heading)) < MIN_CHANGE_DEGREES
    ) {
      return;
    }
    emit({ heading, accuracy, permissionDenied: false, screenAligned: motionDriven });
  };

  async function start() {
    const { status } = await requestLocationPermission();
    if (cancelled) return;
    if (status !== 'granted') {
      emit({ ...current, permissionDenied: true });
      return;
    }

    if (Platform.OS === 'android') {
      const available = await DeviceMotion.isAvailableAsync().catch(() => false);
      if (cancelled) return;
      if (available) {
        DeviceMotion.setUpdateInterval(MOTION_INTERVAL_MS);
        motionSubscription = DeviceMotion.addListener((measurement) => {
          const rotation = measurement.rotation;
          if (!rotation) return;
          const magnetic = headingFromOrientation(
            rotation.alpha,
            rotation.beta,
            rotation.gamma,
            measurement.orientation ?? 0,
          );
          if (magnetic == null) return;
          motionDriven = true;
          fused = smoothHeading(fused, normalizeHeading(magnetic + declination), MOTION_SMOOTHING);
          publish(fused);
        });
      }
    }

    headingSubscription = await Location.watchHeadingAsync((reading) => {
      accuracy = reading.accuracy;
      declination = magneticDeclination(reading.magHeading, reading.trueHeading) ?? declination;
      if (motionDriven) return;
      const raw = reading.trueHeading >= 0 ? reading.trueHeading : reading.magHeading;
      fused = smoothHeading(fused, raw, HEADING_SMOOTHING);
      publish(fused);
    });
    if (cancelled) headingSubscription.remove();
  }

  start().catch(() => {});
  return () => {
    cancelled = true;
    headingSubscription?.remove();
    motionSubscription?.remove();
    current = INITIAL;
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!stopSource) stopSource = startSource();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && stopSource) {
      stopSource();
      stopSource = null;
    }
  };
}

function snapshot(): CompassState {
  return current;
}

export function useCompassHeading(): CompassState {
  return useSyncExternalStore(subscribe, snapshot);
}
