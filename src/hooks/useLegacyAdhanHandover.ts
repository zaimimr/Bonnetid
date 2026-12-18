import { useEffect } from 'react';
import { isIrnApp } from '@/lib/appIdentity';
import { useSettings, useSettingsHydrated } from '@/store/settings';
import { stopLegacyAdhanBridge } from '../../modules/prayer-widget';

export function useLegacyAdhanHandover() {
  const hydrated = useSettingsHydrated();
  const handedOver = useSettings((state) => state.onboardingDone || state.notificationsEnabled);

  useEffect(() => {
    if (isIrnApp && hydrated && handedOver) stopLegacyAdhanBridge();
  }, [hydrated, handedOver]);
}
