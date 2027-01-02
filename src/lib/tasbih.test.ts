import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  AFTER_PRAYER_STEPS,
  DHIKR,
  DHIKR_CATEGORIES,
  DHIKR_IDS,
  DHIKR_INFO,
  MAX_TARGET,
  advance,
  dhikrIn,
  hasDhikrInfo,
  phraseOf,
  ringBeads,
  ringKind,
  seriesTotal,
  linkedParts,
  beadsFilled,
  initialTasbih,
  jumpTo,
  stepFractions,
  targetOf,
  totalKey,
  type TasbihState,
  type TasbihStep,
} from './tasbih.ts';

function run(state: TasbihState, steps: TasbihStep[], taps: number) {
  let current = state;
  const results = [];
  for (let i = 0; i < taps; i++) {
    const { next, result } = advance(current, steps);
    current = next;
    results.push(result);
  }
  return { state: current, results };
}

test('after-prayer series runs 3 astaghfirullah, then 33, 33, 33 and one closing tahlil', () => {
  const start = initialTasbih('after-prayer');
  assert.equal(totalKey(start, AFTER_PRAYER_STEPS), 'astaghfirullah');
  const { state, results } = run(start, AFTER_PRAYER_STEPS, 103);
  assert.equal(state.done, true);
  assert.equal(results.filter((r) => r === 'step').length, 4);
  assert.equal(results.at(-1), 'done');
  assert.equal(results.filter((r) => r === 'done').length, 1);
});

test('step boundaries reset the count and move on', () => {
  const { state } = run(initialTasbih('after-prayer'), AFTER_PRAYER_STEPS, 36);
  assert.equal(state.step, 2);
  assert.equal(state.count, 0);
  assert.equal(totalKey(state, AFTER_PRAYER_STEPS), 'alhamdulillah');
});

test('a 99 step laps every 33 without moving on', () => {
  const steps: TasbihStep[] = [{ dhikr: 'astaghfirullah', target: 99 }];
  const { state, results } = run(initialTasbih('custom'), steps, 66);
  assert.equal(state.count, 66);
  assert.equal(results.filter((r) => r === 'lap').length, 2);
  assert.equal(run(state, steps, 33).state.done, true);
});

test('free count with a goal finishes at the goal, without one it never does', () => {
  assert.equal(run(initialTasbih('free', 99), [], 99).state.done, true);
  const open = run(initialTasbih('free', null), [], 500).state;
  assert.equal(open.done, false);
  assert.equal(open.count, 500);
  assert.equal(totalKey(open, []), 'free');
});

test('one bead per count up to 33, wrapping rounds above', () => {
  const state = initialTasbih('free', 11);
  assert.equal(beadsFilled({ ...state, count: 5 }, 11), 5);
  assert.equal(beadsFilled({ ...state, done: true }, 10), 10);
  assert.equal(beadsFilled({ ...state, count: 40 }, 99), 7);
  assert.equal(beadsFilled({ ...state, count: 40 }, null), 7);
  assert.equal(beadsFilled({ ...state, done: true }, 99), 33);
});

test('ring shape follows the target', () => {
  assert.equal(ringKind(1), 'once');
  assert.equal(ringKind(3), 'arcs');
  assert.equal(ringKind(10), 'beads');
  assert.equal(ringKind(null), 'beads');
  assert.equal(ringBeads(10), 10);
  assert.equal(ringBeads(33), 33);
  assert.equal(ringBeads(100), 33);
  assert.equal(ringBeads(null), 33);
});

test('free count follows the chosen dhikr', () => {
  const state = initialTasbih('free', 33);
  assert.equal(totalKey(state, [], 'alhamdulillah'), 'alhamdulillah');
  assert.equal(phraseOf(state, [], null), null);
  assert.equal(phraseOf(state, [], 'subhanallah'), DHIKR.subhanallah);
});

test('every dhikr has a phrase, a category and a sane default count', () => {
  for (const id of DHIKR_IDS) {
    assert.ok(DHIKR[id].arabic.length > 0, id);
    assert.ok(DHIKR[id].transliteration.length > 0, id);
    assert.ok(DHIKR_INFO[id].categories.length > 0, id);
    assert.ok(DHIKR_INFO[id].count >= 1 && DHIKR_INFO[id].count <= MAX_TARGET, id);
  }
  for (const category of DHIKR_CATEGORIES) assert.ok(dhikrIn(category).length > 0, category);
});

test('series total sums step targets', () => {
  assert.equal(seriesTotal(AFTER_PRAYER_STEPS), 103);
});

test('step fractions and jumping', () => {
  const state = { ...initialTasbih('after-prayer'), step: 2, count: 11 };
  assert.deepEqual(stepFractions(state, AFTER_PRAYER_STEPS), [1, 1, 1 / 3, 0, 0]);
  const jumped = jumpTo(state, 4, AFTER_PRAYER_STEPS);
  assert.equal(jumped.step, 4);
  assert.equal(jumped.count, 0);
  assert.equal(targetOf(jumped, AFTER_PRAYER_STEPS), 1);
  assert.equal(jumpTo(state, 9, AFTER_PRAYER_STEPS), state);
});

test('long dhikr splits into matching colour-linked parts, short ones do not', () => {
  const parts = linkedParts(DHIKR.tahlil);
  assert.equal(parts?.arabic.length, 2);
  assert.equal(parts?.transliteration.length, 2);
  assert.equal(linkedParts(DHIKR.subhanallah), null);
});

test('a dhikr without virtue or explanation text has no info to open', () => {
  assert.equal(hasDhikrInfo('subhanallah'), true);
  assert.equal(hasDhikrInfo('rabbi-inni-audhu-bika'), false);
});

test('arabic and urdu dhikr names are plain script without leftover marks', () => {
  for (const lang of ['ar', 'ur']) {
    const file = join(process.cwd(), 'src/i18n/locales', lang, 'tasbih.json');
    const names: Record<string, string> = JSON.parse(readFileSync(file, 'utf8')).names;
    for (const id of DHIKR_IDS) {
      const name = names[id];
      assert.ok(name, `${lang} ${id}`);
      assert.doesNotMatch(name, /[\u064B-\u065F\u0670\u0671\u06D6-\u06ED]/, `${lang} ${id}`);
      assert.doesNotMatch(name, /\u0622(?![\u0621-\u064A])/, `${lang} ${id}`);
    }
  }
});
