import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createRetryingStorage } from './retryingStorage.ts';

function fakeDisk() {
  const files = new Map<string, string>();
  const disk = { full: false, writes: 0 };
  const storage: StateStorage = {
    getItem: async (name) => files.get(name) ?? null,
    setItem: async (name, value) => {
      disk.writes += 1;
      if (disk.full) throw new Error('no space');
      files.set(name, value);
    },
    removeItem: async (name) => {
      files.delete(name);
    },
  };
  return { disk, storage };
}

async function openApp(storage: StateStorage) {
  const store = create<{ sound: string }>()(
    persist(() => ({ sound: 'default' }), {
      name: 'settings',
      storage: createJSONStorage(() => storage),
      skipHydration: true,
    }),
  );
  await store.persist.rehydrate();
  return store;
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a choice made while the disk is full is saved by the next retry', async () => {
  const { disk, storage } = fakeDisk();
  const errors: unknown[] = [];
  const retrying = createRetryingStorage(storage, (error) => errors.push(error));
  const store = await openApp(retrying);

  disk.full = true;
  store.setState({ sound: 'adhan' });
  await settle();
  assert.equal(errors.length, 1);
  assert.equal((await openApp(storage)).getState().sound, 'default');

  disk.full = false;
  await retrying.retryFailed();
  assert.equal((await openApp(storage)).getState().sound, 'adhan');
});

test('each retry writes once and stops after success', async () => {
  const { disk, storage } = fakeDisk();
  const retrying = createRetryingStorage(storage, () => {});
  disk.full = true;
  await retrying.setItem('settings', 'a');
  await retrying.retryFailed();
  assert.equal(disk.writes, 2);
  disk.full = false;
  await retrying.retryFailed();
  await retrying.retryFailed();
  assert.equal(disk.writes, 3);
});

test('a newer saved value is not replaced by an older failed one', async () => {
  const { disk, storage } = fakeDisk();
  const retrying = createRetryingStorage(storage, () => {});
  disk.full = true;
  await retrying.setItem('settings', 'old');
  disk.full = false;
  await retrying.setItem('settings', 'new');
  await retrying.retryFailed();
  assert.equal(await storage.getItem('settings'), 'new');
});
