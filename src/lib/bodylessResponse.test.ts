import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodylessResponse } from './bodylessResponse.ts';

test('the body stream is never opened, so there is nothing to cancel', async () => {
  const response = new Response('{"ok":true}', { status: 202, headers: { 'retry-after': '5' } });
  let opened = false;
  Object.defineProperty(response, 'body', {
    get: () => {
      opened = true;
      return null;
    },
  });
  const wrapped = bodylessResponse(response);

  assert.equal(wrapped.body, null);
  assert.equal(wrapped.status, 202);
  assert.equal(wrapped.headers?.get('retry-after'), '5');
  assert.deepEqual(await wrapped.json(), { ok: true });
  assert.equal(opened, false);
});
