import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDE_FRESH_MS, guideKnownEmpty, toMosqueGuide, type MosqueGuideRow } from './mosqueGuide.ts';

function row(overrides: Partial<MosqueGuideRow>): MosqueGuideRow {
  return {
    id: 1,
    kind: 'entrance',
    image_url: 'https://cdn.example/a.jpg',
    image_width: 1600,
    image_height: 1200,
    caption: null,
    sort_order: 0,
    ...overrides,
  };
}

test('a row maps to a photo with its shape and trimmed caption', () => {
  assert.deepEqual(toMosqueGuide([row({ id: 7, caption: '  Inngang fra bakgården ' })]), [
    {
      id: '7',
      kind: 'entrance',
      image_url: 'https://cdn.example/a.jpg',
      aspect: 1600 / 1200,
      caption: 'Inngang fra bakgården',
    },
  ]);
});

test('photos follow the fixed kind order, then the mosque sort order, then the row order', () => {
  const photos = toMosqueGuide([
    row({ id: 1, kind: 'parking', sort_order: 0 }),
    row({ id: 2, kind: 'wudu', sort_order: 5 }),
    row({ id: 3, kind: 'entrance', sort_order: 9 }),
    row({ id: 4, kind: 'prayer_hall', sort_order: null }),
    row({ id: 5, kind: 'prayer_hall', sort_order: 2 }),
    row({ id: 6, kind: 'entrance_women', sort_order: 1 }),
    row({ id: 7, kind: 'entrance', sort_order: 9 }),
  ]);
  assert.deepEqual(
    photos.map((photo) => photo.id),
    ['3', '7', '6', '2', '5', '4', '1'],
  );
});

test('rows without a usable image are left out', () => {
  const photos = toMosqueGuide([
    row({ id: 1, image_url: null }),
    row({ id: 2, image_url: '   ' }),
    row({ id: 3, image_url: 'logo.png' }),
    row({ id: 4, image_url: 'javascript:alert(1)' }),
    row({ id: 5, image_url: ' https://cdn.example/b.jpg ' }),
  ]);
  assert.deepEqual(
    photos.map((photo) => [photo.id, photo.image_url]),
    [['5', 'https://cdn.example/b.jpg']],
  );
});

test('an unknown or missing kind is shown last as other', () => {
  const photos = toMosqueGuide([
    row({ id: 1, kind: 'library' }),
    row({ id: 2, kind: null }),
    row({ id: 3, kind: ' Wudu_Women ' }),
  ]);
  assert.deepEqual(
    photos.map((photo) => [photo.id, photo.kind]),
    [
      ['3', 'wudu_women'],
      ['1', 'other'],
      ['2', 'other'],
    ],
  );
});

test('missing or extreme image sizes fall back to a calm shape', () => {
  const aspect = (width: number | null, height: number | null) =>
    toMosqueGuide([row({ image_width: width, image_height: height })])[0].aspect;
  assert.equal(aspect(null, null), 4 / 3);
  assert.equal(aspect(1600, 0), 4 / 3);
  assert.equal(aspect(-5, 100), 4 / 3);
  assert.equal(aspect(4000, 500), 2);
  assert.equal(aspect(500, 4000), 0.5);
});

test('empty caption becomes null and a missing id still gives a stable key', () => {
  const [photo] = toMosqueGuide([row({ id: null, caption: '   ' })]);
  assert.equal(photo.caption, null);
  assert.equal(photo.id, 'row-0');
});

test('no rows, null or undefined give an empty guide', () => {
  assert.deepEqual(toMosqueGuide([]), []);
  assert.deepEqual(toMosqueGuide(null), []);
  assert.deepEqual(toMosqueGuide(undefined), []);
});

test('the entry is hidden only while a recent check said the guide is empty', () => {
  const now = 1_800_000_000_000;
  const [photo] = toMosqueGuide([row({})]);
  assert.equal(guideKnownEmpty(undefined, 0, now), false);
  assert.equal(guideKnownEmpty([], 0, now), false);
  assert.equal(guideKnownEmpty([], now - 1000, now), true);
  assert.equal(guideKnownEmpty([], now - GUIDE_FRESH_MS, now), false);
  assert.equal(guideKnownEmpty([photo], now - 1000, now), false);
});
