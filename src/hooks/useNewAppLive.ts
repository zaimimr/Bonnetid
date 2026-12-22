import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { IRN_APP_LOOKUP_URL } from '@/lib/appIdentity';
import { newAppIsLive } from '@/lib/handoff';

const LIVE_KEY = 'bonnetid-new-app-live';

async function checkNewAppLive(): Promise<boolean> {
  if ((await AsyncStorage.getItem(LIVE_KEY)) === 'true') return true;
  const response = await fetch(IRN_APP_LOOKUP_URL);
  const live = newAppIsLive(await response.json());
  if (live) await AsyncStorage.setItem(LIVE_KEY, 'true');
  return live;
}

export function useNewAppLive(wanted: boolean): boolean {
  const needsCheck = wanted && Platform.OS === 'ios';
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!needsCheck) return;
    let cancelled = false;
    checkNewAppLive().then(
      (result) => {
        if (!cancelled) setLive(result);
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [needsCheck]);

  return wanted && (live || Platform.OS !== 'ios');
}
