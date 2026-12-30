import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addHomeBlock,
  customizationChanges,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_HOME_LAYOUT,
  moveHomeBlock,
  moveSlot,
  DEFAULT_TAB_SLOTS,
  HOME_BLOCK_IDS,
  keepAfterPrayerBelow,
  normalizeHomeLayout,
  normalizeSlots,
  orderHomeBlocks,
  setHomeBlockVisible,
  shownHomeBlocks,
  toggleSlot,
  upgradeDefault,
  type HomeBlockId,
} from './customization.ts';

test('normalizeSlots drops unknown and duplicate ids and caps length', () => {
  assert.deepEqual(normalizeSlots(['qibla', 'nope', 'qibla', 'duas', 'tasbih', 'tracker'], 3, []), [
    'qibla',
    'duas',
    'tasbih',
  ]);
  assert.deepEqual(normalizeSlots(undefined, 3, DEFAULT_TAB_SLOTS), DEFAULT_TAB_SLOTS);
  assert.deepEqual(normalizeSlots([], 3, DEFAULT_TAB_SLOTS), []);
});

test('toggleSlot adds until max and removes', () => {
  assert.deepEqual(toggleSlot(['calendar'], 'qibla', 3), ['calendar', 'qibla']);
  assert.deepEqual(toggleSlot(['calendar', 'qibla'], 'calendar', 3), ['qibla']);
  assert.deepEqual(toggleSlot(['calendar', 'qibla', 'duas'], 'tasbih', 3), ['calendar', 'qibla', 'duas']);
});

test('normalizeHomeLayout keeps the saved order, adds missing blocks, forces locked visible', () => {
  const layout = normalizeHomeLayout([
    { id: 'prayer-times', visible: false },
    { id: 'night', visible: false },
    { id: 'bogus', visible: true },
    { id: 'night', visible: true },
  ]);
  assert.deepEqual(
    layout.filter((block) => block.id === 'prayer-times' || block.id === 'night'),
    [
      { id: 'prayer-times', visible: true },
      { id: 'night', visible: false },
    ],
  );
  assert.deepEqual(layout[0], { id: 'prayer-times', visible: true });
  assert.equal(layout.length, HOME_BLOCK_IDS.length);
  assert.deepEqual(normalizeHomeLayout(null).map((block) => block.id), [...HOME_BLOCK_IDS]);
});

test('orderHomeBlocks applies the dragged order and keeps hidden blocks last', () => {
  const layout = setHomeBlockVisible(normalizeHomeLayout([]), 'night', false);
  const visible = layout.filter((block) => block.visible).map((block) => block.id);
  const ordered = orderHomeBlocks(layout, [...visible].reverse());
  assert.deepEqual(ordered.map((block) => block.id), [...[...visible].reverse(), 'night', 'extra-times']);
  assert.equal(ordered.at(-1)?.visible, false);
});

test('addHomeBlock shows a hidden block after the visible ones', () => {
  const layout = setHomeBlockVisible(setHomeBlockVisible(normalizeHomeLayout([]), 'night', false), 'season', false);
  const added = addHomeBlock(layout, 'night');
  const index = added.findIndex((block) => block.id === 'night');
  assert.deepEqual(added[index], { id: 'night', visible: true });
  assert.equal(added[index - 1].visible, true);
  assert.deepEqual(added[index + 1], { id: 'season', visible: false });
});

test('setHomeBlockVisible keeps locked blocks visible', () => {
  const layout = normalizeHomeLayout([]);
  const hidden = setHomeBlockVisible(layout, 'season', false);
  assert.equal(hidden.find((block) => block.id === 'season')?.visible, false);
  assert.equal(setHomeBlockVisible(layout, 'next-prayer', false), layout);
});

test('upgradeDefault replaces only an untouched previous default', () => {
  assert.deepEqual(upgradeDefault(['calendar', 'qibla'], ['calendar', 'qibla'], ['calendar', 'qibla', 'mosques']), [
    'calendar',
    'qibla',
    'mosques',
  ]);
  assert.deepEqual(upgradeDefault(['qibla', 'calendar'], ['calendar', 'qibla'], ['calendar', 'qibla', 'mosques']), [
    'qibla',
    'calendar',
  ]);
  assert.deepEqual(upgradeDefault(['calendar'], ['calendar', 'qibla'], ['calendar', 'qibla', 'mosques']), ['calendar']);
});

test('moveSlot swaps with the neighbour and stops at the ends', () => {
  assert.deepEqual(moveSlot(['calendar', 'qibla', 'duas'], 'qibla', -1), ['qibla', 'calendar', 'duas']);
  assert.deepEqual(moveSlot(['calendar', 'qibla', 'duas'], 'qibla', 1), ['calendar', 'duas', 'qibla']);
  const slots = ['calendar', 'qibla'];
  assert.equal(moveSlot(slots, 'calendar', -1), slots);
  assert.equal(moveSlot(slots, 'qibla', 1), slots);
  assert.equal(moveSlot(slots, 'duas', 1), slots);
});

test('moveHomeBlock moves past hidden blocks to the next shown one', () => {
  const layout = setHomeBlockVisible(DEFAULT_HOME_LAYOUT, 'shortcuts', false);
  const down = moveHomeBlock(layout, 'next-prayer', 1);
  assert.deepEqual(
    down.filter((block) => block.visible).map((block) => block.id).slice(0, 2),
    ['announcement', 'next-prayer'],
  );
  assert.equal(down.length, HOME_BLOCK_IDS.length);
  assert.equal(down.find((block) => block.id === 'shortcuts')?.visible, false);
});

test('moveHomeBlock leaves the layout alone at the ends and for hidden blocks', () => {
  const layout = setHomeBlockVisible(DEFAULT_HOME_LAYOUT, 'shortcuts', false);
  assert.equal(moveHomeBlock(layout, 'next-prayer', -1), layout);
  assert.equal(moveHomeBlock(layout, 'special-days', 1), layout);
  assert.equal(moveHomeBlock(layout, 'shortcuts', 1), layout);
});

test('the after-prayer card never sits above the prayer times', () => {
  assert.deepEqual(keepAfterPrayerBelow(['next-prayer', 'after-prayer', 'night', 'prayer-times', 'fasting']), [
    'next-prayer',
    'night',
    'prayer-times',
    'after-prayer',
    'fasting',
  ]);
  const below: HomeBlockId[] = ['prayer-times', 'fasting', 'after-prayer'];
  assert.equal(keepAfterPrayerBelow(below), below);
  const without: HomeBlockId[] = ['after-prayer', 'next-prayer'];
  assert.equal(keepAfterPrayerBelow(without), without);

  const saved = normalizeHomeLayout([
    { id: 'next-prayer', visible: true },
    { id: 'shortcuts', visible: true },
    { id: 'after-prayer', visible: true },
    { id: 'announcement', visible: true },
    { id: 'season', visible: true },
    { id: 'night', visible: true },
    { id: 'prayer-times', visible: true },
    { id: 'fasting', visible: true },
    { id: 'extra-times', visible: false },
    { id: 'special-days', visible: true },
  ]);
  assert.deepEqual(shownHomeBlocks(saved), shownHomeBlocks(DEFAULT_HOME_LAYOUT));
  assert.equal(customizationChanges(DEFAULT_CUSTOMIZATION, { ...DEFAULT_CUSTOMIZATION, homeLayout: saved }).any, false);
});

test('moving the prayer times down takes the after-prayer card along', () => {
  const down = shownHomeBlocks(moveHomeBlock(DEFAULT_HOME_LAYOUT, 'prayer-times', 1));
  const at = down.indexOf('prayer-times');
  assert.deepEqual(down.slice(at - 1, at + 2), ['fasting', 'prayer-times', 'after-prayer']);
  assert.equal(moveHomeBlock(DEFAULT_HOME_LAYOUT, 'after-prayer', -1), DEFAULT_HOME_LAYOUT);
  const up = shownHomeBlocks(moveHomeBlock(DEFAULT_HOME_LAYOUT, 'fasting', -1));
  assert.deepEqual(up.slice(up.indexOf('prayer-times'), up.indexOf('prayer-times') + 3), [
    'prayer-times',
    'fasting',
    'after-prayer',
  ]);
});

test('customizationChanges reports which part changed', () => {
  const same = customizationChanges(DEFAULT_CUSTOMIZATION, { ...DEFAULT_CUSTOMIZATION });
  assert.deepEqual(same, { home: false, shortcuts: false, tabs: false, any: false });

  const tabs = customizationChanges(DEFAULT_CUSTOMIZATION, { ...DEFAULT_CUSTOMIZATION, tabSlots: ['qibla'] });
  assert.deepEqual(tabs, { home: false, shortcuts: false, tabs: true, any: true });

  const home = customizationChanges(DEFAULT_CUSTOMIZATION, {
    ...DEFAULT_CUSTOMIZATION,
    homeLayout: moveHomeBlock(DEFAULT_HOME_LAYOUT, 'night', -1),
  });
  assert.deepEqual(home, { home: true, shortcuts: false, tabs: false, any: true });
});

test('customizationChanges ignores the order of hidden blocks', () => {
  const hidden = setHomeBlockVisible(setHomeBlockVisible(DEFAULT_HOME_LAYOUT, 'night', false), 'season', false);
  const after = [
    ...hidden.filter((block) => block.visible),
    ...hidden.filter((block) => !block.visible).reverse(),
  ];
  assert.equal(
    customizationChanges(
      { ...DEFAULT_CUSTOMIZATION, homeLayout: hidden },
      { ...DEFAULT_CUSTOMIZATION, homeLayout: after },
    ).any,
    false,
  );
});

test('extra times is off by default and switches on like the other cards', () => {
  const hidden = (layout: { id: string; visible: boolean }[]) =>
    layout.filter((block) => !block.visible).map((block) => block.id);
  assert.deepEqual(hidden(DEFAULT_HOME_LAYOUT), ['extra-times']);
  assert.deepEqual(hidden(normalizeHomeLayout([{ id: 'next-prayer', visible: true }])), ['extra-times']);
  assert.equal(customizationChanges(DEFAULT_CUSTOMIZATION, {
    ...DEFAULT_CUSTOMIZATION,
    homeLayout: DEFAULT_HOME_LAYOUT.filter((block) => block.id !== 'extra-times'),
  }).any, false);
  const shown = addHomeBlock(DEFAULT_HOME_LAYOUT, 'extra-times');
  assert.deepEqual(shown.at(-1), { id: 'extra-times', visible: true });
  assert.deepEqual(hidden(normalizeHomeLayout(shown)), []);
});

test('a block that is new to a saved layout lands after the block it follows by default', () => {
  const saved = [
    { id: 'special-days', visible: true },
    { id: 'prayer-times', visible: true },
    { id: 'next-prayer', visible: true },
    { id: 'night', visible: false },
  ];
  const ids = normalizeHomeLayout(saved).map((block) => block.id);
  assert.deepEqual(ids.slice(0, 4), ['special-days', 'prayer-times', 'after-prayer', 'fasting']);
  assert.equal(normalizeHomeLayout(saved).find((block) => block.id === 'fasting')?.visible, true);
});
