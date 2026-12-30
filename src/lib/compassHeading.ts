const DEG = Math.PI / 180;
const BLEND_START = Math.sin(60 * DEG);
const BLEND_END = Math.sin(80 * DEG);
const MIN_HORIZONTAL = 1e-3;

export type TurnDirection = 'left' | 'right';

export function normalizeHeading(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

export function headingDelta(from: number, to: number): number {
  return ((((to - from + 180) % 360) + 360) % 360) - 180;
}

export function headingFromOrientation(
  alpha: number,
  beta: number,
  gamma: number,
  screenRotationDegrees = 0,
): number | null {
  const sA = Math.sin(-alpha);
  const cA = Math.cos(-alpha);
  const sP = Math.sin(-beta);
  const cP = Math.cos(-beta);
  const sR = Math.sin(gamma);
  const cR = Math.cos(gamma);

  const right = [cR * cA - sR * sP * sA, -cR * sA - sR * sP * cA, -sR * cP];
  const top = [cP * sA, cP * cA, -sP];
  const back = [-(sR * cA + cR * sP * sA), sR * sA - cR * sP * cA];

  const sS = Math.sin(screenRotationDegrees * DEG);
  const cS = Math.cos(screenRotationDegrees * DEG);
  const up = [0, 1, 2].map((axis) => cS * top[axis] + sS * right[axis]);

  const upLength = Math.hypot(up[0], up[1]);
  const backLength = Math.hypot(back[0], back[1]);
  const raised = Math.min(1, Math.max(0, (up[2] - BLEND_START) / (BLEND_END - BLEND_START)));
  const upright = backLength < MIN_HORIZONTAL ? 0 : raised * raised * (3 - 2 * raised);
  const flat = upLength < MIN_HORIZONTAL ? 0 : 1 - upright;

  const east =
    (flat > 0 ? (flat * up[0]) / upLength : 0) + (upright > 0 ? (upright * back[0]) / backLength : 0);
  const north =
    (flat > 0 ? (flat * up[1]) / upLength : 0) + (upright > 0 ? (upright * back[1]) / backLength : 0);
  if (Math.hypot(east, north) < MIN_HORIZONTAL) return null;
  return normalizeHeading(Math.atan2(east, north) / DEG);
}

export function smoothHeading(previous: number | null, next: number, factor: number): number {
  if (previous == null) return next;
  return normalizeHeading(previous + headingDelta(previous, next) * factor);
}

export function magneticDeclination(magHeading: number, trueHeading: number): number | null {
  if (magHeading < 0 || trueHeading < 0) return null;
  return headingDelta(magHeading, trueHeading);
}

export function dialRotation(previousRotation: number, heading: number): number {
  return previousRotation + headingDelta(previousRotation, -heading);
}

export function markerScreenAngle(heading: number, bearing: number): number {
  return headingDelta(heading, bearing);
}

export function turnDirection(heading: number, bearing: number): TurnDirection {
  return markerScreenAngle(heading, bearing) < 0 ? 'left' : 'right';
}

export const INACCURATE_AFTER_MS = 2000;
export const ACCURATE_AFTER_MS = 1000;

export type CompassAccuracyState = { inaccurate: boolean; pendingSince: number | null };

export const STEADY_COMPASS_ACCURACY: CompassAccuracyState = { inaccurate: false, pendingSince: null };

export function isLowCompassAccuracy(accuracy: number | null): boolean {
  return accuracy == null || accuracy <= 1;
}

export function isCompassAccuracySettled(state: CompassAccuracyState, low: boolean): boolean {
  return state.inaccurate === low && state.pendingSince == null;
}

export function trackCompassAccuracy(
  state: CompassAccuracyState,
  low: boolean,
  nowMs: number,
): CompassAccuracyState {
  if (low === state.inaccurate) {
    return state.pendingSince == null ? state : { inaccurate: state.inaccurate, pendingSince: null };
  }
  if (state.pendingSince == null) return { inaccurate: state.inaccurate, pendingSince: nowMs };
  const delay = low ? INACCURATE_AFTER_MS : ACCURATE_AFTER_MS;
  return nowMs - state.pendingSince >= delay ? { inaccurate: low, pendingSince: null } : state;
}
