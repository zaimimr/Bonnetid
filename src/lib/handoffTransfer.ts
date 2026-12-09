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

export async function applyHandoff(payload: HandoffPayload): Promise<void> {
  await AsyncStorage.multiSet(Object.entries(payload));
  await Promise.all([
    useSettings.persist.rehydrate(),
    usePrayerLog.persist.rehydrate(),
    useTasbihStore.persist.rehydrate(),
  ]);
}
