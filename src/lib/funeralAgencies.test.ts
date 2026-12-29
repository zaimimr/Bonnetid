import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toFuneralAgencies, websiteHref, websiteLabel, type FuneralAgencyRow } from './funeralAgencies.ts';

const ROW: FuneralAgencyRow = {
  id: 1,
  name: ' Byrå A ',
  city: ' Oslo ',
  phone: ' +47 400 00 000 ',
  website: 'byra-a.no',
  sort_order: 2,
  published: true,
};

test('a full row maps to trimmed text and a web link', () => {
  assert.deepEqual(toFuneralAgencies([ROW]), [
    { id: 1, name: 'Byrå A', city: 'Oslo', phone: '+47 400 00 000', website: 'https://byra-a.no' },
  ]);
});

test('unpublished, unnamed and id-less agencies are dropped', () => {
  assert.deepEqual(
    toFuneralAgencies([
      { ...ROW, published: false },
      { ...ROW, published: null },
      { ...ROW, name: '  ' },
      { ...ROW, id: 'x' },
    ]),
    [],
  );
});

test('city, phone and website may be empty', () => {
  assert.deepEqual(toFuneralAgencies([{ ...ROW, id: '9', city: null, phone: '', website: null }]), [
    { id: 9, name: 'Byrå A', city: null, phone: null, website: null },
  ]);
});

test('agencies follow sort order, then name, with unordered last', () => {
  const names = toFuneralAgencies([
    { ...ROW, id: 1, name: 'Øst', sort_order: null },
    { ...ROW, id: 2, name: 'Bergen byrå', sort_order: 2 },
    { ...ROW, id: 3, name: 'Alfa', sort_order: null },
    { ...ROW, id: 4, name: 'Zeta', sort_order: '1' },
    { ...ROW, id: 5, name: 'Arna byrå', sort_order: 2 },
  ]).map((agency) => agency.name);
  assert.deepEqual(names, ['Zeta', 'Arna byrå', 'Bergen byrå', 'Alfa', 'Øst']);
});

test('only web addresses become links', () => {
  assert.equal(websiteHref('byra-a.no'), 'https://byra-a.no');
  assert.equal(websiteHref(' http://www.byra-a.no/kontakt '), 'http://www.byra-a.no/kontakt');
  assert.equal(websiteHref('HTTPS://byra-a.no'), 'HTTPS://byra-a.no');
  assert.equal(websiteHref('javascript:alert(1)'), null);
  assert.equal(websiteHref('mailto:post@byra-a.no'), null);
  assert.equal(websiteHref('tel:40000000'), null);
  assert.equal(websiteHref('see our page'), null);
  assert.equal(websiteHref('byra'), null);
  assert.equal(websiteHref(''), null);
  assert.equal(websiteHref(null), null);
});

test('the web address is shown without scheme, www and trailing slash', () => {
  assert.equal(websiteLabel('https://www.byra-a.no/'), 'byra-a.no');
  assert.equal(websiteLabel('http://byra-a.no/kontakt'), 'byra-a.no/kontakt');
});
