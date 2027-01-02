import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSupportReply, notificationKey } from './supportPush.ts';

const push = (trigger: unknown, date = 1) => ({ date, request: { identifier: 'a', trigger } });

test('a push with the support link is a support reply', () => {
  assert.equal(isSupportReply(push({ type: 'push', payload: { aps: {}, link: 'bonnetid://feedback' } })), true);
});

test('a push from Android carries the link in the content data', () => {
  const request = { identifier: 'a', trigger: { type: 'push' }, content: { data: { link: 'bonnetid://feedback' } } };
  assert.equal(isSupportReply({ date: 1, request }), true);
});

test('prayer notifications and other pushes are not support replies', () => {
  assert.equal(isSupportReply(push(null)), false);
  assert.equal(isSupportReply(push({ type: 'date', value: 1 })), false);
  assert.equal(isSupportReply(push({ type: 'push', payload: null })), false);
  assert.equal(isSupportReply(push({ type: 'push', payload: { link: 'bonnetid://qibla' } })), false);
});

test('two replies that share an identifier keep separate keys', () => {
  assert.notEqual(notificationKey(push(null, 1)), notificationKey(push(null, 2)));
});
