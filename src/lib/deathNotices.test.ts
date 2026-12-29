import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  deathNoticesInCity,
  janazahPlace,
  janazahWhen,
  needsMosqueNames,
  phoneHref,
  phoneLabel,
  toDeathNotice,
  toDeathNotices,
  visibleDeathNotices,
  type DeathNoticeRow,
} from './deathNotices.ts';

const ROW: DeathNoticeRow = {
  id: 7,
  mosque_id: '971258470',
  location_iso: 'NO0301',
  deceased_name: '  Ola Nordmann ',
  age: 72,
  janazah_at: '2027-01-08T13:30:00+01:00',
  janazah_place: ' Al-Noor ',
  burial_place: 'Alfaset gravlund',
  contact_name: 'Kari',
  contact_phone: '+47 400 00 000',
  message: '',
  consent_confirmed: true,
  published: true,
  expires_at: '2027-01-15T13:30:00+01:00',
};

test('a full row maps to the app type with trimmed text and UTC instants', () => {
  assert.deepEqual(toDeathNotice(ROW), {
    id: 7,
    mosque_id: '971258470',
    location_iso: 'NO0301',
    name: 'Ola Nordmann',
    age: 72,
    janazah_at: '2027-01-08T12:30:00.000Z',
    janazah_place: 'Al-Noor',
    burial_place: 'Alfaset gravlund',
    contact_name: 'Kari',
    contact_phone: '+47 400 00 000',
    message: null,
    expires_at: '2027-01-15T12:30:00.000Z',
  });
});

test('optional columns may all be empty', () => {
  const notice = toDeathNotice({
    ...ROW,
    mosque_id: null,
    location_iso: null,
    age: null,
    janazah_at: null,
    janazah_place: null,
    burial_place: null,
    contact_name: null,
    contact_phone: null,
    message: null,
  });
  assert.equal(notice?.name, 'Ola Nordmann');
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

test('city filter keeps only that city, and no city keeps all', () => {
  const notices = toDeathNotices([
    { ...ROW, id: 1 },
    { ...ROW, id: 2, location_iso: 'NO3201' },
    { ...ROW, id: 3, location_iso: null },
  ]);
  assert.deepEqual(deathNoticesInCity(notices, 'NO3201').map((n) => n.id), [2]);
  assert.deepEqual(deathNoticesInCity(notices, null).map((n) => n.id), [1, 2, 3]);
  assert.deepEqual(deathNoticesInCity(notices, 'NO5001'), []);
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

test('the mosque list is only needed when a notice has a mosque and no written place', () => {
  const [written, unplaced, orphan] = toDeathNotices([
    { ...ROW, id: 1 },
    { ...ROW, id: 2, janazah_place: null },
    { ...ROW, id: 3, janazah_place: null, mosque_id: null },
  ]);
  assert.equal(needsMosqueNames([written, orphan]), false);
  assert.equal(needsMosqueNames([written, unplaced]), true);
  assert.equal(needsMosqueNames([]), false);
});
