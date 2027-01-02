export function createSyncGate() {
  let lastKey: string | null = null;
  let failed = false;
  return {
    enter(key: string): boolean {
      if (key === lastKey) return false;
      lastKey = key;
      failed = false;
      return true;
    },
    fail(key: string) {
      if (key === lastKey) failed = true;
    },
    reopen(): boolean {
      if (!failed) return false;
      failed = false;
      lastKey = null;
      return true;
    },
  };
}
