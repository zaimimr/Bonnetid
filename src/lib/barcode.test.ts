import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expandUpcE, normalizeScannedBarcode } from './barcode.ts';

test('UPC-E expands to the UPC-A the product is registered under', () => {
  assert.equal(expandUpcE('04252614'), '042100005264');
  assert.equal(expandUpcE('01234505'), '012000003455');
  assert.equal(expandUpcE('01234535'), '012300000455');
  assert.equal(expandUpcE('01234545'), '012340000055');
  assert.equal(expandUpcE('01234565'), '012345000065');
});

test('codes that are not UPC-E are not expanded', () => {
  assert.equal(expandUpcE('7038010000737'), null);
  assert.equal(expandUpcE('96385074'), null);
  assert.equal(expandUpcE('0425261'), null);
});

test('only a UPC-E scan is rewritten, as a 13 digit code', () => {
  assert.equal(normalizeScannedBarcode(' 04252614 ', 'upc_e'), '0042100005264');
  assert.equal(normalizeScannedBarcode('04252614', 'org.gs1.UPC-E'), '0042100005264');
  assert.equal(normalizeScannedBarcode('04252614', 'ean8'), '04252614');
  assert.equal(normalizeScannedBarcode('7038010000737', 'ean13'), '7038010000737');
});
