import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSyncGate } from './syncGate.ts';

test('the same key runs once', () => {
  const gate = createSyncGate();
  assert.equal(gate.enter('a'), true);
  assert.equal(gate.enter('a'), false);
  assert.equal(gate.reopen(), false);
  assert.equal(gate.enter('b'), true);
});

test('a failed sync runs again only after a reopen, once per reopen', () => {
  const gate = createSyncGate();
  gate.enter('a');
  gate.fail('a');
  assert.equal(gate.enter('a'), false);
  assert.equal(gate.reopen(), true);
  assert.equal(gate.enter('a'), true);
  assert.equal(gate.reopen(), false);
  assert.equal(gate.enter('a'), false);
});

test('a late failure of an older sync does not reopen a newer one', () => {
  const gate = createSyncGate();
  gate.enter('a');
  gate.enter('b');
  gate.fail('a');
  assert.equal(gate.reopen(), false);
});
