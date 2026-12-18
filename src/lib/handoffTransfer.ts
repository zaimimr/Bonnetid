import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { IRN_APP_ID } from './appIdentity';
import { HANDOFF_KEYS, buildHandoffPayload, type HandoffPayload } from './handoff';
import { usePrayerLog } from '@/store/prayerLog';
import { useSettings } from '@/store/settings';
import { useTasbihStore } from '@/store/tasbih';

export async function sendHandoff(): Promise<boolean> {
  const stored = Object.fromEntries(await AsyncStorage.multiGet([...HANDOFF_KEYS]));
  const data = encodeURIComponent(JSON.stringify(buildHandoffPayload(stored)));
  try {
    await Linking.openURL(`${IRN_APP_ID}://handoff?data=${data}`);
    return true;
  } catch {
    return false;
  }
}

export function openIrnApp(): Promise<void> {
  return Linking.openURL(`${IRN_APP_ID}://`);
}

type RestorableStore = {
  setState: (state: never) => void;
  persist: {
    getOptions: () => { version?: number; migrate?: (state: unknown, version: number) => unknown };
  };
};

async function restore(store: RestorableStore, raw: string | undefined): Promise<void> {
  if (!raw) return;
  const { state, version = 0 } = JSON.parse(raw) as { state: unknown; version?: number };
  const { version: current = 0, migrate } = store.persist.getOptions();
  const restored = version === current || !migrate ? state : await migrate(state, version);
  store.setState(restored as never);
}

export async function applyHandoff(payload: HandoffPayload): Promise<void> {
  await Promise.all([
    restore(useSettings, payload['bonnetid-settings']),
    restore(usePrayerLog, payload['bonnetid-prayer-log']),
    restore(useTasbihStore, payload['bonnetid-tasbih']),
  ]);
  usePrayerLog.getState().syncFromNative();
}
