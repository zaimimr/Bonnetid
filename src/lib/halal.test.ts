import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HalalPlace, HalalProduct } from '../api/types.ts';
import {
  certificateValid,
  formatCertificateDate,
  halalAddressLine,
  halalMapsUrl,
  halalSegments,
  halalStaleTime,
  isHalalRequest,
  loadHalal,
  toHalalPlace,
  toHalalPlaces,
  toHalalProduct,
  toHalalProducts,
  visibleHalalPlaces,
  visibleHalalProducts,
  type HalalPlaceRow,
  type HalalProductRow,
} from './halal.ts';

const TODAY = '2027-03-10';
const OSLO = { lat: 59.9139, lon: 10.7522 };

function placeRow(overrides: Partial<HalalPlaceRow> = {}): HalalPlaceRow {
  return {
    id: 7,
    name: ' Lahore Grill ',
    kind: 'restaurant',
    address: 'Storgata 1',
    post_no: '0155',
    lat: 59.914,
    lon: 10.75,
    scope: 'kun kylling',
    certified_from: '2026-01-01',
    certified_to: '2027-12-31',
    ...overrides,
  };
}

function place(overrides: Partial<HalalPlace> = {}): HalalPlace {
  return { ...toHalalPlace(placeRow())!, ...overrides };
}

function product(overrides: Partial<HalalProduct> = {}): HalalProduct {
  return {
    id: '1',
    ean: '7038010000010',
    name: 'Kyllingfilet',
    brand: 'Den Stolte Hane',
    certified_from: '2026-01-01',
    certified_to: '2027-12-31',
    ...overrides,
  };
}

test('place row maps to the app type with trimmed text and a string id', () => {
  assert.deepEqual(toHalalPlace(placeRow()), {
    id: '7',
    name: 'Lahore Grill',
    kind: 'restaurant',
    address: 'Storgata 1',
    post_no: '0155',
    lat: 59.914,
    lon: 10.75,
    scope: 'kun kylling',
    certified_from: '2026-01-01',
    certified_to: '2027-12-31',
  });
});

test('place row: numeric strings, timestamps and empty text are normalised', () => {
  const mapped = toHalalPlace(
    placeRow({
      lat: '59.9',
      lon: '10.7',
      post_no: 155,
      scope: '  ',
      address: '',
      kind: 'BAKERY',
      certified_to: '2027-12-31T00:00:00+00:00',
    }),
  )!;
  assert.equal(mapped.lat, 59.9);
  assert.equal(mapped.lon, 10.7);
  assert.equal(mapped.post_no, '155');
  assert.equal(mapped.scope, null);
  assert.equal(mapped.address, null);
  assert.equal(mapped.kind, 'bakery');
  assert.equal(mapped.certified_to, '2027-12-31');
});

test('place row: unknown kind and unusable coordinates become null', () => {
  assert.equal(toHalalPlace(placeRow({ kind: 'kiosk' }))!.kind, null);
  for (const [lat, lon] of [
    [null, 10.7],
    [0, 0],
    ['abc', 10.7],
    [91, 10.7],
    [59.9, 181],
  ] as const) {
    const mapped = toHalalPlace(placeRow({ lat, lon }))!;
    assert.equal(mapped.lat, null);
    assert.equal(mapped.lon, null);
  }
});

test('rows without id or name are dropped, a missing list is empty', () => {
  assert.equal(toHalalPlace(placeRow({ name: ' ' })), null);
  assert.equal(toHalalPlace(placeRow({ id: null })), null);
  assert.equal(toHalalPlaces([placeRow(), placeRow({ name: null })]).length, 1);
  assert.deepEqual(toHalalPlaces(null), []);
  assert.deepEqual(toHalalProducts(undefined), []);
});

test('product row maps to the app type and keeps a numeric EAN as text', () => {
  const row: HalalProductRow = {
    id: 3,
    ean: 7038010000010,
    name: ' Kyllingfilet',
    brand: '',
    certified_from: null,
    certified_to: '2027-06-30',
  };
  assert.deepEqual(toHalalProduct(row), {
    id: '3',
    ean: '7038010000010',
    name: 'Kyllingfilet',
    brand: null,
    certified_from: null,
    certified_to: '2027-06-30',
  });
  assert.equal(toHalalProduct({ ...row, name: null }), null);
});

test('certificate is valid on its first and last day and not outside them', () => {
  const item = { certified_from: '2027-03-10', certified_to: '2027-03-10' };
  assert.equal(certificateValid(item, '2027-03-10'), true);
  assert.equal(certificateValid(item, '2027-03-09'), false);
  assert.equal(certificateValid(item, '2027-03-11'), false);
  assert.equal(certificateValid({ certified_from: null, certified_to: null }, TODAY), true);
});

test('places: expired and not yet valid certificates are hidden', () => {
  const visible = visibleHalalPlaces(
    [
      place({ id: 'a', name: 'Gyldig' }),
      place({ id: 'b', name: 'Utløpt', certified_to: '2027-03-09' }),
      place({ id: 'c', name: 'Fremtidig', certified_from: '2027-04-01' }),
    ],
    { query: '', todayIso: TODAY, coords: null },
  );
  assert.deepEqual(visible.map((item) => item.place.id), ['a']);
});

test('places: sorted by distance when the position is known, places without coordinates last', () => {
  const visible = visibleHalalPlaces(
    [
      place({ id: 'bergen', name: 'Bergen', lat: 60.39, lon: 5.32 }),
      place({ id: 'none', name: 'Aaa uten kart', lat: null, lon: null }),
      place({ id: 'oslo', name: 'Oslo', lat: 59.92, lon: 10.75 }),
    ],
    { query: '', todayIso: TODAY, coords: OSLO },
  );
  assert.deepEqual(visible.map((item) => item.place.id), ['oslo', 'bergen', 'none']);
  assert.ok(visible[0].distance! < 2);
  assert.equal(visible[2].distance, null);
});

test('places: sorted by name with no distances when the position is unknown', () => {
  const visible = visibleHalalPlaces(
    [place({ id: '1', name: 'Østkant Kebab' }), place({ id: '2', name: 'Anatolia' })],
    { query: '', todayIso: TODAY, coords: null },
  );
  assert.deepEqual(visible.map((item) => item.place.name), ['Anatolia', 'Østkant Kebab']);
  assert.ok(visible.every((item) => item.distance == null));
});

test('places: search matches name, address, post number, scope and kind label, all words required', () => {
  const places = [
    place({ id: '1', name: 'Lahore Grill', address: 'Storgata 1', post_no: '0155' }),
    place({ id: '2', name: 'Bakeriet', kind: 'bakery', address: 'Torggata 5', post_no: '0181', scope: null }),
  ];
  const ids = (query: string) =>
    visibleHalalPlaces(places, {
      query,
      todayIso: TODAY,
      coords: null,
      kindLabel: (kind) => (kind === 'bakery' ? 'Bakeri' : 'Restaurant'),
    }).map((item) => item.place.id);
  assert.deepEqual(ids('  LAHORE '), ['1']);
  assert.deepEqual(ids('torggata'), ['2']);
  assert.deepEqual(ids('0155'), ['1']);
  assert.deepEqual(ids('kylling'), ['1']);
  assert.deepEqual(ids('bakeri'), ['2']);
  assert.deepEqual(ids('grill storgata'), ['1']);
  assert.deepEqual(ids('grill torggata'), []);
});

test('products: valid only, sorted by name, searchable by name, brand and EAN', () => {
  const products = [
    product({ id: '1', name: 'Pølse', brand: 'Alfathi', ean: '111' }),
    product({ id: '2', name: 'Kyllingfilet', brand: 'Hane', ean: '222' }),
    product({ id: '3', name: 'Utløpt', certified_to: '2027-01-01' }),
  ];
  const ids = (query: string) =>
    visibleHalalProducts(products, { query, todayIso: TODAY }).map((item) => item.id);
  assert.deepEqual(ids(''), ['2', '1']);
  assert.deepEqual(ids('alfathi'), ['1']);
  assert.deepEqual(ids('222'), ['2']);
  assert.deepEqual(ids('utløpt'), []);
});

test('address line and certificate date', () => {
  assert.equal(halalAddressLine({ address: 'Storgata 1', post_no: '0155' }), 'Storgata 1, 0155');
  assert.equal(halalAddressLine({ address: null, post_no: '0155' }), '0155');
  assert.equal(halalAddressLine({ address: null, post_no: null }), null);
  assert.equal(formatCertificateDate('2027-12-31'), '31.12.2027');
  assert.equal(formatCertificateDate('2027-12-31', 'en-GB'), '31/12/2027');
  assert.equal(formatCertificateDate('2027-01-05', 'ur-PK-u-nu-latn'), '05/01/2027');
  assert.match(formatCertificateDate('2027-12-31', 'ar-u-nu-latn') ?? '', /^31\D+12\D+2027$/);
  assert.equal(formatCertificateDate(null), null);
  assert.equal(formatCertificateDate('snart'), null);
});

test('maps link uses coordinates, falls back to the address, and is missing without either', () => {
  const base = { name: 'Lahore Grill', address: 'Storgata 1', post_no: '0155', lat: 59.9, lon: 10.7 };
  assert.equal(halalMapsUrl(base, 'ios'), 'maps:?daddr=59.9,10.7&q=Lahore%20Grill');
  assert.equal(halalMapsUrl(base, 'android'), 'geo:0,0?q=59.9,10.7(Lahore%20Grill)');
  assert.equal(
    halalMapsUrl({ ...base, lat: null, lon: null }, 'android'),
    'geo:0,0?q=Lahore%20Grill%2C%20Storgata%201%2C%200155',
  );
  assert.equal(
    halalMapsUrl({ ...base, lat: null, lon: null, address: null, post_no: null }, 'ios'),
    null,
  );
});

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

test('cache: a filled list is kept 7 days, an empty one an hour, nothing at all waits 5 minutes', () => {
  assert.equal(halalStaleTime({ items: [{}], fetchedAt: 1000 }, 1000), 7 * DAY);
  assert.equal(halalStaleTime({ items: [], fetchedAt: 1000 }, 1000), HOUR);
  assert.equal(halalStaleTime(null, 1000), 5 * MINUTE);
  assert.equal(halalStaleTime(undefined, 0), 5 * MINUTE);
});

test('cache: a failed fetch keeps the list it had and does not make it look newly fetched', async () => {
  const previous = { items: ['Lahore Grill'], fetchedAt: 1000 };
  const failing = () => Promise.reject(new Error('503'));

  assert.equal(await loadHalal(failing, previous, 9 * DAY), previous);
  assert.equal(await loadHalal(failing, undefined, 9 * DAY), null);
  assert.equal(await loadHalal(failing, null, 9 * DAY), null);
  assert.deepEqual(await loadHalal(() => Promise.resolve(['Ny']), previous, 9 * DAY), {
    items: ['Ny'],
    fetchedAt: 9 * DAY,
  });
  assert.deepEqual(await loadHalal(() => Promise.resolve([]), previous, 9 * DAY), {
    items: [],
    fetchedAt: 9 * DAY,
  });
});

test('cache: a list kept after a failed fetch is tried again after 5 minutes, not after another 7 days', () => {
  const kept = { items: [{}], fetchedAt: 1000 };
  assert.equal(halalStaleTime(kept, 1000 + 8 * DAY), 5 * MINUTE);
  assert.equal(halalStaleTime(kept, 1000 + 3 * DAY), 4 * DAY);
  assert.equal(halalStaleTime({ items: [], fetchedAt: 1000 }, 1000 + 2 * HOUR), 5 * MINUTE);
  assert.equal(halalStaleTime(kept, 500), 7 * DAY);
});

test('only halal table requests are recognised as halal requests', () => {
  assert.equal(isHalalRequest('https://x.test/rest/v1/halal_place?select=id&active=eq.true'), true);
  assert.equal(isHalalRequest('https://x.test/rest/v1/halal_product?select=id'), true);
  assert.equal(isHalalRequest('https://x.test/rest/v1/mosque?select=id'), false);
  assert.equal(isHalalRequest('https://x.test/rest/v1/prayertime?name=eq.halal_place'), false);
});

test('the Halal screen offers only the parts that are switched on', () => {
  assert.deepEqual(halalSegments(true, true), ['places', 'products', 'scanner']);
  assert.deepEqual(halalSegments(true, false), ['places', 'products']);
  assert.deepEqual(halalSegments(false, true), ['scanner']);
  assert.deepEqual(halalSegments(false, false), []);
});
