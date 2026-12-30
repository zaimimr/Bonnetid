import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCURATE_AFTER_MS,
  INACCURATE_AFTER_MS,
  STEADY_COMPASS_ACCURACY,
  dialRotation,
  headingDelta,
  headingFromOrientation,
  isCompassAccuracySettled,
  isLowCompassAccuracy,
  magneticDeclination,
  markerScreenAngle,
  normalizeHeading,
  smoothHeading,
  trackCompassAccuracy,
  turnDirection,
  type CompassAccuracyState,
} from './compassHeading.ts';

type Vector = [number, number, number];
type Pose = { right: Vector; top: Vector; out: Vector };

const DEG = Math.PI / 180;

function cross(a: Vector, b: Vector): Vector {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Vector, b: Vector): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function rotate(vector: Vector, axis: Vector, degrees: number): Vector {
  const cos = Math.cos(degrees * DEG);
  const sin = Math.sin(degrees * DEG);
  const turned = cross(axis, vector);
  const along = dot(axis, vector) * (1 - cos);
  return [0, 1, 2].map((i) => vector[i] * cos + turned[i] * sin + axis[i] * along) as Vector;
}

function rotatePose(pose: Pose, axis: Vector, degrees: number): Pose {
  return {
    right: rotate(pose.right, axis, degrees),
    top: rotate(pose.top, axis, degrees),
    out: rotate(pose.out, axis, degrees),
  };
}

function flatFacing(heading: number): Pose {
  const h = heading * DEG;
  return {
    right: [Math.cos(h), -Math.sin(h), 0],
    top: [Math.sin(h), Math.cos(h), 0],
    out: [0, 0, 1],
  };
}

function raiseTop(pose: Pose, degrees: number): Pose {
  return rotatePose(pose, pose.right, degrees);
}

function rollSideways(pose: Pose, degrees: number): Pose {
  return rotatePose(pose, pose.top, degrees);
}

function androidRotation(pose: Pose): { alpha: number; beta: number; gamma: number } {
  const azimuth = Math.atan2(pose.top[0], pose.top[1]);
  const pitch = Math.asin(-pose.top[2]);
  const roll = Math.atan2(-pose.right[2], pose.out[2]);
  return { alpha: -azimuth, beta: -pitch, gamma: roll };
}

function headingOf(pose: Pose, screenRotation = 0): number | null {
  const { alpha, beta, gamma } = androidRotation(pose);
  return headingFromOrientation(alpha, beta, gamma, screenRotation);
}

function assertHeading(actual: number | null, expected: number, tolerance = 0.01) {
  assert.notEqual(actual, null);
  const off = Math.abs(headingDelta(actual as number, expected));
  assert.ok(off <= tolerance, `expected ${expected}, got ${actual}`);
}

test('a flat phone reports the direction its top edge points', () => {
  for (const heading of [0, 1, 45, 90, 148, 180, 270, 359]) {
    assertHeading(headingOf(flatFacing(heading)), heading);
  }
});

test('tilting a flat phone sideways does not move the heading', () => {
  for (const roll of [-30, -20, -5, 5, 20, 30]) {
    assertHeading(headingOf(rollSideways(flatFacing(148), roll)), 148);
  }
});

test('a phone held at reading angle and tilted sideways keeps the heading', () => {
  for (const raise of [15, 30, 45, 55]) {
    for (const roll of [-20, 20]) {
      assertHeading(headingOf(rollSideways(raiseTop(flatFacing(148), raise), roll)), 148);
    }
  }
});

test('lowering the top edge below level keeps the heading', () => {
  assertHeading(headingOf(raiseTop(flatFacing(300), -40)), 300);
});

test('an upright phone reports the direction the back camera faces', () => {
  for (const heading of [0, 90, 148, 315]) {
    assertHeading(headingOf(raiseTop(flatFacing(heading), 88)), heading);
  }
  const turned = rotatePose(raiseTop(flatFacing(148), 88), [0, 0, 1], -30);
  assertHeading(headingOf(turned), 178);
});

test('the heading stays continuous while the phone is raised from flat to upright', () => {
  for (let raise = 0; raise <= 89; raise += 1) {
    assertHeading(headingOf(raiseTop(flatFacing(148), raise)), 148);
  }
});

test('a rotated screen reports the direction the top of the screen points', () => {
  assertHeading(headingOf(flatFacing(100), 90), 190);
  assertHeading(headingOf(flatFacing(100), -90), 10);
  assertHeading(headingOf(flatFacing(100), 180), 280);
  assertHeading(headingOf(rollSideways(flatFacing(100), 20), 90), 190, 0.5);
});

test('a phone with the screen facing straight down along its top edge has no heading', () => {
  assert.equal(headingOf(raiseTop(flatFacing(148), -90)), null);
});

test('heading differences take the short way around north', () => {
  assert.equal(headingDelta(350, 10), 20);
  assert.equal(headingDelta(10, 350), -20);
  assert.equal(headingDelta(0, 180), -180);
  assert.equal(headingDelta(-725, 5), 10);
  assert.equal(normalizeHeading(-10), 350);
  assert.equal(normalizeHeading(725), 5);
});

test('smoothing crosses north instead of swinging through south', () => {
  assert.equal(smoothHeading(null, 123, 0.25), 123);
  assert.equal(smoothHeading(350, 10, 0.5), 0);
  assert.equal(smoothHeading(10, 350, 0.5), 0);
  assert.equal(smoothHeading(358, 4, 0.25), 359.5);
  assert.equal(smoothHeading(2, 356, 0.5), 359);
});

test('declination is true minus magnetic and is skipped without a true heading', () => {
  assert.equal(magneticDeclination(100, 104.5), 4.5);
  assert.equal(magneticDeclination(358, 3), 5);
  assert.equal(magneticDeclination(3, 358), -5);
  assert.equal(magneticDeclination(100, -1), null);
  assert.equal(normalizeHeading(358 + (magneticDeclination(358, 3) as number)), 3);
});

test('the dial turns against the heading and never spins the long way', () => {
  assert.equal(dialRotation(0, 90), -90);
  assert.equal(dialRotation(-350, 10), -370);
  assert.equal(dialRotation(-10, 350), 10);
  assert.equal(normalizeHeading(dialRotation(720, 45)), 315);
});

test('the Kaaba marker sits right of the pointer when the qibla is clockwise of the heading', () => {
  assert.equal(markerScreenAngle(100, 148), 48);
  assert.equal(markerScreenAngle(200, 148), -52);
  assert.equal(markerScreenAngle(350, 10), 20);
  assert.equal(turnDirection(100, 148), 'right');
  assert.equal(turnDirection(200, 148), 'left');
  assert.equal(turnDirection(350, 10), 'right');
  assert.equal(turnDirection(10, 350), 'left');
});

function runAccuracy(samples: [number, boolean][]): CompassAccuracyState {
  return samples.reduce(
    (state, [at, low]) => trackCompassAccuracy(state, low, at),
    STEADY_COMPASS_ACCURACY,
  );
}

test('low and unknown heading accuracy count as low', () => {
  assert.equal(isLowCompassAccuracy(null), true);
  assert.equal(isLowCompassAccuracy(0), true);
  assert.equal(isLowCompassAccuracy(1), true);
  assert.equal(isLowCompassAccuracy(2), false);
  assert.equal(isLowCompassAccuracy(3), false);
});

test('the compass warning waits until accuracy has been low for a while', () => {
  assert.equal(runAccuracy([[0, true]]).inaccurate, false);
  assert.equal(runAccuracy([[0, true], [INACCURATE_AFTER_MS - 1, true]]).inaccurate, false);
  assert.deepEqual(runAccuracy([[0, true], [INACCURATE_AFTER_MS, true]]), {
    inaccurate: true,
    pendingSince: null,
  });
});

test('a short dip in accuracy never shows the warning', () => {
  const state = runAccuracy([
    [0, true],
    [1500, false],
    [1600, true],
    [3000, true],
  ]);
  assert.equal(state.inaccurate, false);
  assert.equal(state.pendingSince, 1600);
  assert.equal(trackCompassAccuracy(state, true, 1600 + INACCURATE_AFTER_MS).inaccurate, true);
});

test('the compass warning clears only after accuracy has recovered for a while', () => {
  const shown = runAccuracy([[0, true], [INACCURATE_AFTER_MS, true]]);
  const recovering = trackCompassAccuracy(shown, false, 5000);
  assert.equal(recovering.inaccurate, true);
  assert.equal(trackCompassAccuracy(recovering, false, 5000 + ACCURATE_AFTER_MS - 1).inaccurate, true);
  const flicker = trackCompassAccuracy(recovering, true, 5500);
  assert.deepEqual(flicker, { inaccurate: true, pendingSince: null });
  assert.equal(trackCompassAccuracy(recovering, false, 5000 + ACCURATE_AFTER_MS).inaccurate, false);
});

test('a steady compass accuracy state is returned unchanged', () => {
  assert.equal(trackCompassAccuracy(STEADY_COMPASS_ACCURACY, false, 100), STEADY_COMPASS_ACCURACY);
  assert.equal(isCompassAccuracySettled(STEADY_COMPASS_ACCURACY, false), true);
  assert.equal(isCompassAccuracySettled(STEADY_COMPASS_ACCURACY, true), false);
  assert.equal(isCompassAccuracySettled({ inaccurate: true, pendingSince: 5 }, true), false);
});
