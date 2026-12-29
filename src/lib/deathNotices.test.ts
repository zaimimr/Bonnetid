import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeFilterValue,
  deathNoticeShareText,
  filterDeathNotices,
  janazahDayOffset,
  janazahMosque,
  janazahPlace,
  janazahWhen,
  lifeYears,
  needsMosqueNames,
  noticeCities,
  noticeSources,
  phoneHref,
  phoneLabel,
  splitDeathNotices,
  toDeathNotice,
  toDeathNotices,
  visibleDeathNotices,
  type DeathNoticeRow,
} from './deathNotices.ts';

const ROW: DeathNoticeRow = {
  id: 7,
  mosque_id: '971258470',
  location_iso: 'NO0301',
  city: ' Oslo ',
  deceased_name: '  Ola Nordmann ',
  birth_year: 1954,
  death_year: '2027',
  age: 72,
  janazah_at: '2027-01-08T13:30:00+01:00',
  janazah_place: ' Al-Noor ',
  burial_place: 'Alfaset gravlund',
  contact_name: 'Kari',
  contact_phone: '+47 400 00 000',
  message: '',
  source_name: ' Byrå A ',
  consent_confirmed: true,
  published: true,
  expires_at: '2027-01-15T13:30:00+01:00',
};

test('a full row maps to the app type with trimmed text and UTC instants', () => {
  assert.deepEqual(toDeathNotice(ROW), {
    id: 7,
    mosque_id: '971258470',
    location_iso: 'NO0301',
    city: 'Oslo',
    name: 'Ola Nordmann',
    birth_year: 1954,
    death_year: 2027,
    age: 72,
    janazah_at: '2027-01-08T12:30:00.000Z',
    janazah_place: 'Al-Noor',
    burial_place: 'Alfaset gravlund',
    contact_name: 'Kari',
    contact_phone: '+47 400 00 000',
    message: null,
    source: 'Byrå A',
    expires_at: '2027-01-15T12:30:00.000Z',
  });
});

test('optional columns may all be empty', () => {
  const notice = toDeathNotice({
    ...ROW,
    mosque_id: null,
    location_iso: null,
    city: null,
    birth_year: null,
    death_year: null,
    age: null,
    janazah_at: null,
    janazah_place: null,
    burial_place: null,
    contact_name: null,
    contact_phone: null,
    message: null,
    source_name: null,
  });
  assert.equal(notice?.name, 'Ola Nordmann');
  assert.equal(notice?.city, null);
  assert.equal(notice?.source, null);
  assert.equal(notice?.birth_year, null);
  assert.equal(notice?.janazah_at, null);
  assert.equal(notice?.age, null);
});

test('rows without name, consent, publication or a valid expiry are dropped', () => {
  assert.equal(toDeathNotice({ ...ROW, deceased_name: '  ' }), null);
  assert.equal(toDeathNotice({ ...ROW, consent_confirmed: false }), null);
  assert.equal(toDeathNotice({ ...ROW, consent_confirmed: null }), null);
  assert.equal(toDeathNotice({ ...ROW, published: false }), null);
  assert.equal(toDeathNotice({ ...ROW, expires_at: null }), null);
  assert.equal(toDeathNotice({ ...ROW, expires_at: 'soon' }), null);
  assert.deepEqual(toDeathNotices([{ ...ROW, published: false }, ROW]).map((n) => n.id), [7]);
});

test('bigint ids as strings, odd ages and a bad janazah time are tolerated', () => {
  assert.equal(toDeathNotice({ ...ROW, id: '9007' })?.id, 9007);
  assert.equal(toDeathNotice({ ...ROW, id: 'x' }), null);
  assert.equal(toDeathNotice({ ...ROW, age: '45' })?.age, 45);
  assert.equal(toDeathNotice({ ...ROW, age: -1 })?.age, null);
  assert.equal(toDeathNotice({ ...ROW, age: 400 })?.age, null);
  assert.equal(toDeathNotice({ ...ROW, age: 3.5 })?.age, null);
  assert.equal(toDeathNotice({ ...ROW, janazah_at: 'friday' })?.janazah_at, null);
});

test('expired notices disappear and the newest comes first', () => {
  const notices = toDeathNotices([
    { ...ROW, id: 1 },
    { ...ROW, id: 3 },
    { ...ROW, id: 2, expires_at: '2027-01-09T00:00:00Z' },
  ]);
  assert.deepEqual(
    visibleDeathNotices(notices, new Date('2027-01-08T00:00:00Z')).map((n) => n.id),
    [3, 2, 1],
  );
  assert.deepEqual(
    visibleDeathNotices(notices, new Date('2027-01-09T00:00:00Z')).map((n) => n.id),
    [3, 1],
  );
  assert.deepEqual(visibleDeathNotices(notices, new Date('2027-02-01T00:00:00Z')), []);
  assert.deepEqual(notices.map((n) => n.id), [1, 3, 2]);
});

test('birth and death year show together or not at all', () => {
  const years = (row: Partial<DeathNoticeRow>) => {
    const notice = toDeathNotice({ ...ROW, ...row });
    return notice ? lifeYears(notice) : undefined;
  };
  assert.equal(years({}), '1954\u20132027');
  assert.equal(years({ birth_year: null }), null);
  assert.equal(years({ death_year: null }), null);
  assert.equal(years({ birth_year: 2028 }), null);
  assert.equal(years({ birth_year: 'nineteen' }), null);
  assert.equal(years({ birth_year: 19.5 }), null);
  assert.equal(years({ death_year: 20270 }), null);
});

test('janazah day is counted in Norwegian days from today', () => {
  const now = new Date('2027-01-08T22:30:00Z');
  assert.equal(janazahDayOffset('2027-01-08T12:30:00.000Z', now), 0);
  assert.equal(janazahDayOffset('2027-01-08T23:30:00.000Z', now), 1);
  assert.equal(janazahDayOffset('2027-01-09T12:00:00.000Z', now), 1);
  assert.equal(janazahDayOffset('2027-01-07T12:00:00.000Z', now), -1);
  assert.equal(janazahDayOffset('2027-01-10T12:00:00.000Z', now), 2);
  assert.equal(janazahDayOffset('2027-01-08T23:30:00.000Z', new Date('2027-01-08T23:05:00Z')), 0);
  assert.equal(janazahDayOffset('2027-03-28T10:00:00.000Z', new Date('2027-03-27T23:30:00Z')), 0);
  assert.equal(janazahDayOffset(null, now), null);
});

test('upcoming come soonest first, earlier days newest first, expired are gone', () => {
  const notices = toDeathNotices([
    { ...ROW, id: 1, janazah_at: '2027-01-10T12:00:00Z' },
    { ...ROW, id: 2, janazah_at: null },
    { ...ROW, id: 3, janazah_at: '2027-01-08T08:00:00Z' },
    { ...ROW, id: 4, janazah_at: '2027-01-06T12:00:00Z' },
    { ...ROW, id: 5, janazah_at: '2027-01-07T12:00:00Z' },
    { ...ROW, id: 6, janazah_at: '2027-01-09T12:00:00Z', expires_at: '2027-01-08T00:00:00Z' },
    { ...ROW, id: 7, janazah_at: null },
  ]);
  const { upcoming, recent } = splitDeathNotices(notices, new Date('2027-01-08T15:00:00Z'));
  assert.deepEqual(upcoming.map((n) => n.id), [3, 1, 7, 2]);
  assert.deepEqual(recent.map((n) => n.id), [5, 4]);
});

test('city and source chips list each value once, sorted', () => {
  const notices = toDeathNotices([
    { ...ROW, id: 1, city: 'Oslo', source_name: 'Byrå B' },
    { ...ROW, id: 2, city: 'Bergen', source_name: 'Byrå A' },
    { ...ROW, id: 3, city: 'Oslo', source_name: null },
    { ...ROW, id: 4, city: null, source_name: 'Byrå A' },
  ]);
  assert.deepEqual(noticeCities(notices), ['Bergen', 'Oslo']);
  assert.deepEqual(noticeSources(notices), ['Byrå A', 'Byrå B']);
  assert.deepEqual(noticeCities([]), []);
});

test('a cached notice without a city does not break the city chips', () => {
  const [oslo, cached] = toDeathNotices([
    { ...ROW, id: 1, city: 'Oslo' },
    { ...ROW, id: 2, city: 'Bergen' },
  ]);
  const withoutCity = { ...cached, city: undefined } as unknown as typeof cached;
  assert.deepEqual(noticeCities([oslo, withoutCity]), ['Oslo']);
});

test('city and source filters combine, and no filter keeps all', () => {
  const notices = toDeathNotices([
    { ...ROW, id: 1, city: 'Oslo', source_name: 'Byrå B' },
    { ...ROW, id: 2, city: 'Bergen', source_name: 'Byrå A' },
    { ...ROW, id: 3, city: 'Oslo', source_name: 'Byrå A' },
    { ...ROW, id: 4, city: null, source_name: null },
  ]);
  const ids = (city: string | null, source: string | null) =>
    filterDeathNotices(notices, { city, source }).map((n) => n.id);
  assert.deepEqual(ids(null, null), [1, 2, 3, 4]);
  assert.deepEqual(ids('Oslo', null), [1, 3]);
  assert.deepEqual(ids(null, 'Byrå A'), [2, 3]);
  assert.deepEqual(ids('Oslo', 'Byrå A'), [3]);
  assert.deepEqual(ids('Bergen', 'Byrå B'), []);
});

test('a chosen filter that is no longer in the list falls back to all', () => {
  assert.equal(activeFilterValue('Oslo', ['Bergen', 'Oslo']), 'Oslo');
  assert.equal(activeFilterValue('Oslo', ['Bergen']), null);
  assert.equal(activeFilterValue(null, ['Bergen']), null);
});

test('shared text has one line per given detail', () => {
  assert.equal(
    deathNoticeShareText(['Ola Nordmann (1954\u20132027)', ' Fredag 8. januar 2027 · 13:30 ', null, '', undefined, 'Kilde: Byrå A']),
    'Ola Nordmann (1954\u20132027)\nFredag 8. januar 2027 · 13:30\nKilde: Byrå A',
  );
  assert.equal(deathNoticeShareText([null, ' ']), '');
});

test('janazah time is shown as Norwegian wall clock in winter and summer', () => {
  assert.deepEqual(janazahWhen('2027-01-08T12:30:00.000Z'), {
    year: 2027,
    monthIndex: 0,
    day: 8,
    time: '13:30',
  });
  assert.deepEqual(janazahWhen('2027-07-02T12:30:00.000Z'), {
    year: 2027,
    monthIndex: 6,
    day: 2,
    time: '14:30',
  });
});

test('janazah late in the evening UTC lands on the next Norwegian day', () => {
  assert.deepEqual(janazahWhen('2026-12-31T23:15:00.000Z'), {
    year: 2027,
    monthIndex: 0,
    day: 1,
    time: '00:15',
  });
});

test('missing or unreadable janazah time gives nothing', () => {
  assert.equal(janazahWhen(null), null);
  assert.equal(janazahWhen('later'), null);
});

test('phone link keeps digits and a leading plus', () => {
  assert.equal(phoneHref('+47 400 00 000'), 'tel:+4740000000');
  assert.equal(phoneHref('400 00 000'), 'tel:40000000');
  assert.equal(phoneHref('ring Kari'), null);
  assert.equal(phoneHref(null), null);
});

test('phone number is shown left to right in every language', () => {
  assert.equal(phoneLabel('+47 400 00 000'), '\u2066+47 400 00 000\u2069');
});

test('janazah place falls back to the name of the mosque that posted it', () => {
  const mosques = [{ org_nr: '971258470', name: 'Al-Noor Islamic Centre' }];
  const [written, unplaced, orphan] = toDeathNotices([
    { ...ROW, id: 1 },
    { ...ROW, id: 2, janazah_place: null },
    { ...ROW, id: 3, janazah_place: ' ', mosque_id: null },
  ]);
  assert.equal(janazahPlace(written, mosques), 'Al-Noor');
  assert.equal(janazahPlace(unplaced, mosques), 'Al-Noor Islamic Centre');
  assert.equal(janazahPlace(unplaced, undefined), null);
  assert.equal(janazahPlace(unplaced, [{ org_nr: '1', name: 'Other' }]), null);
  assert.equal(janazahPlace(orphan, mosques), null);
});

test('the mosque gets its own line only next to a written place', () => {
  const mosques = [{ org_nr: '971258470', name: 'Al-Noor Islamic Centre' }];
  const [written, unplaced, orphan] = toDeathNotices([
    { ...ROW, id: 1 },
    { ...ROW, id: 2, janazah_place: null },
    { ...ROW, id: 3, mosque_id: null },
  ]);
  assert.equal(janazahMosque(written, mosques), 'Al-Noor Islamic Centre');
  assert.equal(janazahMosque(written, undefined), null);
  assert.equal(janazahMosque(unplaced, mosques), null);
  assert.equal(janazahMosque(orphan, mosques), null);
});

test('the mosque list is only needed when a notice names a mosque', () => {
  const [withMosque, orphan] = toDeathNotices([
    { ...ROW, id: 1 },
    { ...ROW, id: 2, mosque_id: null },
  ]);
  assert.equal(needsMosqueNames([orphan]), false);
  assert.equal(needsMosqueNames([orphan, withMosque]), true);
  assert.equal(needsMosqueNames([]), false);
});
