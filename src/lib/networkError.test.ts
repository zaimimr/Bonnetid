import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PostgrestClient } from '@supabase/postgrest-js';
import { isOfflineError, offlineError } from './networkError.ts';

async function queryError(fetchError: Error) {
  const client = new PostgrestClient('https://x.test', {
    fetch: () => Promise.reject(fetchError),
  });
  const { error } = await client.from('mosque').insert({ id: 1 });
  return error;
}

test('an offline error is recognised in any language', () => {
  assert.equal(isOfflineError(offlineError(new Error('Internett ser ut til å være frakoblet.'))), true);
  assert.equal(isOfflineError(offlineError('no network')), true);
});

test('an offline error is still recognised after supabase has wrapped it', async () => {
  assert.equal(isOfflineError(await queryError(offlineError(new Error('Unable to resolve host')))), true);
});

test('failures with a working connection are not offline errors', async () => {
  assert.equal(isOfflineError(await queryError(new Error('Trust anchor not found'))), false);
  assert.equal(isOfflineError({ message: 'permission denied', code: '42501' }), false);
  assert.equal(isOfflineError(new Error('Request timed out')), false);
  assert.equal(isOfflineError(null), false);
});
