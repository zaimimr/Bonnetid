import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isIrnApp } from '@/lib/appIdentity';
import { HANDOFF_KEYS, buildSharedHandoff, type HandoffPayload } from '@/lib/handoff';
import { useSettings } from '@/store/settings';

const sharesWithIrnApp = Platform.OS === 'ios' && !isIrnApp;

export function useSharedHandoff(): HandoffPayload | null {
  const handoffSent = useSettings((state) => state.handoffSent);
  const [payload, setPayload] = useState<HandoffPayload | null>(null);
  const active = sharesWithIrnApp && !handoffSent;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const refresh = () => {
      AsyncStorage.multiGet([...HANDOFF_KEYS]).then(
        (entries) => {
          if (!cancelled) setPayload(buildSharedHandoff(Object.fromEntries(entries)));
        },
        () => {},
      );
    };
    refresh();
    const subscription = AppState.addEventListener('change', refresh);
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [active]);

  return active ? payload : null;
}
