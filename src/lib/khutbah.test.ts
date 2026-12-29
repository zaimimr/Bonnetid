import assert from 'node:assert/strict';
import { test } from 'node:test';

import { KHUTBAH_LIMIT, khutbahDate, khutbahDirection, khutbahList, toKhutbah, type KhutbahRow } from './khutbah.ts';

function row(overrides: Partial<KhutbahRow> = {}): KhutbahRow {
  return {
    id: 1,
    khutbah_date: '2027-01-08',
    title: 'Tålmodighet',
    summary: null,
    points: [],
    refs: [],
    speaker: null,
    language: 'nb',
    ...overrides,
  };
}

test('a full row maps to the app type', () => {
  assert.deepEqual(
    toKhutbah(
      row({
        id: 42,
        title: '  Tålmodighet  ',
        summary: ' Om sabr. ',
        points: ['Første', ' Andre '],
        refs: [
          { type: 'quran', ref: '2:153', text: 'Søk hjelp i tålmodighet og bønn' },
          { type: 'Hadith', ref: 'Muslim 2999' },
        ],
        speaker: 'Imam Ali',
        language: 'NB',
      }),
    ),
    {
      id: '42',
      date: '2027-01-08',
      title: 'Tålmodighet',
      summary: 'Om sabr.',
      points: ['Første', 'Andre'],
      refs: [
        { type: 'quran', ref: '2:153', text: 'Søk hjelp i tålmodighet og bønn' },
        { type: 'hadith', ref: 'Muslim 2999', text: null },
      ],
      speaker: 'Imam Ali',
      language: 'nb',
    },
  );
});

test('rows without a title or a valid date are dropped', () => {
  assert.equal(toKhutbah(row({ title: '   ' })), null);
  assert.equal(toKhutbah(row({ title: null })), null);
  assert.equal(toKhutbah(row({ khutbah_date: null })), null);
  assert.equal(toKhutbah(row({ khutbah_date: '08.01.2027' })), null);
});

test('a timestamp without a zone is trimmed to the day', () => {
  assert.equal(toKhutbah(row({ khutbah_date: '2027-01-08T00:00:00' }))?.date, '2027-01-08');
  assert.equal(toKhutbah(row({ khutbah_date: '2027-01-08 13:30:00' }))?.date, '2027-01-08');
});

test('a timestamp with a zone gives the Oslo day, winter and summer', () => {
  assert.equal(toKhutbah(row({ khutbah_date: '2027-01-07T23:00:00+00:00' }))?.date, '2027-01-08');
  assert.equal(toKhutbah(row({ khutbah_date: '2027-01-08T00:00:00+01:00' }))?.date, '2027-01-08');
  assert.equal(toKhutbah(row({ khutbah_date: '2027-07-08T22:00:00Z' }))?.date, '2027-07-09');
  assert.equal(toKhutbah(row({ khutbah_date: '2027-01-07 23:00:00+00' }))?.date, '2027-01-08');
  assert.equal(toKhutbah(row({ khutbah_date: '2027-01-07T23:30:00.000+0000' }))?.date, '2027-01-08');
  assert.equal(toKhutbah(row({ khutbah_date: 'not a dateZ' })), null);
});

test('points and refs accept jsonb, text[] and a JSON string, and skip junk', () => {
  const khutbah = toKhutbah(
    row({
      points: '["En", "", 3, null, "To"]',
      refs: '[{"type":"sunnah","ref":"Bukhari 1"}, {"type":"quran"}, "x", null, {"text":"Bare tekst"}]',
    }),
  );
  assert.deepEqual(khutbah?.points, ['En', 'To']);
  assert.deepEqual(khutbah?.refs, [
    { type: 'other', ref: 'Bukhari 1', text: null },
    { type: 'other', ref: null, text: 'Bare tekst' },
  ]);
});

test('null, objects and broken JSON give empty points and refs', () => {
  for (const value of [null, undefined, {}, 'not json', '{"a":1}', 7]) {
    const khutbah = toKhutbah(row({ points: value, refs: value }));
    assert.deepEqual(khutbah?.points, []);
    assert.deepEqual(khutbah?.refs, []);
  }
});

test('a missing language counts as nb', () => {
  assert.equal(toKhutbah(row({ language: null }))?.language, 'nb');
});

test('the list is newest first whatever order the rows come in', () => {
  const list = khutbahList(
    [
      row({ id: 1, khutbah_date: '2026-12-25' }),
      row({ id: 3, khutbah_date: '2027-01-08' }),
      row({ id: 2, khutbah_date: '2027-01-01' }),
    ],
    'nb',
  );
  assert.deepEqual(list.map((khutbah) => khutbah.id), ['3', '2', '1']);
});

test('one language per Friday: app language first, then nb, then whatever exists', () => {
  const rows = [
    row({ id: 1, khutbah_date: '2027-01-08', language: 'ar' }),
    row({ id: 2, khutbah_date: '2027-01-08', language: 'nb' }),
    row({ id: 3, khutbah_date: '2027-01-08', language: 'ur' }),
    row({ id: 4, khutbah_date: '2027-01-01', language: 'ar' }),
  ];
  assert.deepEqual(khutbahList(rows, 'ur').map((khutbah) => khutbah.id), ['3', '4']);
  assert.deepEqual(khutbahList(rows, 'en').map((khutbah) => khutbah.id), ['2', '4']);
  assert.deepEqual(khutbahList(rows, 'ar').map((khutbah) => khutbah.id), ['1', '4']);
});

test('two khutbahs on the same Friday in the same language both show, in the order they came', () => {
  const rows = [
    row({ id: 1, khutbah_date: '2027-01-08', language: 'nb', title: 'Første Jumuah' }),
    row({ id: 2, khutbah_date: '2027-01-08', language: 'en' }),
    row({ id: 3, khutbah_date: '2027-01-08', language: 'nb', title: 'Andre Jumuah' }),
    row({ id: 4, khutbah_date: '2027-01-15', language: 'nb' }),
  ];
  assert.deepEqual(khutbahList(rows, 'nb').map((khutbah) => khutbah.id), ['4', '1', '3']);
  assert.deepEqual(khutbahList(rows, 'en').map((khutbah) => khutbah.id), ['4', '2']);
  assert.deepEqual(khutbahList(rows, 'ur').map((khutbah) => khutbah.id), ['4', '1', '3']);
});

test('invalid rows do not reach the list', () => {
  assert.deepEqual(khutbahList([row({ title: null }), row({ khutbah_date: 'x' })], 'nb'), []);
  assert.deepEqual(khutbahList([], 'nb'), []);
});

test('the date is a local calendar day, not shifted by the time zone', () => {
  const date = khutbahDate(toKhutbah(row({ khutbah_date: '2027-01-08' }))!);
  assert.equal(date.getFullYear(), 2027);
  assert.equal(date.getMonth(), 0);
  assert.equal(date.getDate(), 8);
  assert.equal(date.getDay(), 5);
});

test('the list stops at the limit after one language is picked per Friday', () => {
  const rows: KhutbahRow[] = [];
  for (let week = 0; week < 12; week += 1) {
    const date = new Date(Date.UTC(2027, 0, 1 + week * 7)).toISOString().slice(0, 10);
    for (const language of ['nb', 'en', 'ar', 'ur']) {
      rows.push(row({ id: `${date}-${language}`, khutbah_date: date, language }));
    }
  }
  const list = khutbahList(rows, 'ur');
  assert.equal(list.length, KHUTBAH_LIMIT);
  assert.ok(list.every((khutbah) => khutbah.language === 'ur'));
  assert.equal(list[0].date, '2027-03-19');
  assert.equal(new Set(list.map((khutbah) => khutbah.date)).size, KHUTBAH_LIMIT);
});

test('Arabic and Urdu text reads right to left, the rest left to right', () => {
  const direction = (language: string) => khutbahDirection(toKhutbah(row({ language }))!);
  assert.equal(direction('ar'), 'rtl');
  assert.equal(direction('UR'), 'rtl');
  assert.equal(direction('nb'), 'ltr');
  assert.equal(direction('en'), 'ltr');
});
