import { useEffect } from 'react';
import { language } from '@/lib/i18n';
import { posthog } from '@/lib/telemetry';
import {
  useActiveLocation,
  useActiveMosque,
  useIsCalculatedMode,
  useSettings,
  useSettingsHydrated,
} from '@/store/settings';

export function useAnalyticsContext() {
  const location = useActiveLocation();
  const calculated = useIsCalculatedMode();
  const hasMosque = useActiveMosque() != null;
  const enabled = useSettings((state) => state.analyticsEnabled);
  const hydrated = useSettingsHydrated();
  const irnUpgrade = useSettings((state) => state.upgradeDetectedAt != null);
  const timesMode = calculated ? 'calculated' : hasMosque ? 'mosque' : 'kommune';

  useEffect(() => {
    if (!hydrated) return;
    if (enabled) void posthog.optIn();
    else void posthog.optOut();
  }, [hydrated, enabled]);

  useEffect(() => {
    void posthog.register({
      kommune: location.name,
      times_mode: timesMode,
      travel_mode: calculated,
      app_language: language(),
      irn_upgrade: irnUpgrade,
    });
  }, [location.name, timesMode, calculated, irnUpgrade]);

  useEffect(() => {
    if (hydrated) posthog.setPersonPropertiesForFlags({ irn_upgrade: irnUpgrade }, false);
  }, [hydrated, irnUpgrade]);
}
