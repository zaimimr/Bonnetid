import type { StateStorage } from 'zustand/middleware';

type RetryingStorage = StateStorage & { retryFailed: () => Promise<void> };

export function createRetryingStorage(
  storage: StateStorage,
  onError: (error: unknown) => void,
): RetryingStorage {
  const latest = new Map<string, string>();
  const failed = new Set<string>();

  const write = async (name: string, value: string) => {
    latest.set(name, value);
    try {
      await storage.setItem(name, value);
      if (latest.get(name) === value) failed.delete(name);
    } catch (error) {
      if (latest.get(name) === value) failed.add(name);
      onError(error);
    }
  };

  return {
    getItem: (name) => storage.getItem(name),
    setItem: write,
    removeItem: (name) => {
      latest.delete(name);
      failed.delete(name);
      return storage.removeItem(name);
    },
    retryFailed: async () => {
      for (const name of [...failed]) {
        const value = latest.get(name);
        if (value != null) await write(name, value);
      }
    },
  };
}
