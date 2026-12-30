import { useEffect, useState } from 'react';
import { isIrnApp, isOldAppUpgrade } from '@/lib/appIdentity';
import { loadLegacyIosPrefill, readLegacyPrefill } from '@/lib/legacyIrnFiles';
import { cancelOldAppNotifications } from '@/lib/notifications';
import { track, trackError } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';

export function useOldAppUpgrade(): boolean | null {
  const [upgrade, setUpgrade] = useState<boolean | null>(isIrnApp ? null : false);

  useEffect(() => {
    if (!isIrnApp) return;
    Promise.all([isOldAppUpgrade(), loadLegacyIosPrefill()]).then(
      ([detected, prefill]) => {
        const result = detected || prefill != null;
        setUpgrade(result);
        if (!result) return;
        useSettings.getState().markUpgradeDetected();
        const legacy = readLegacyPrefill();
        track('old_app_upgrade', {
          prefill: legacy != null,
          sound: legacy?.notificationSound ?? 'none',
          notifications: legacy?.notificationsEnabled ?? false,
        });
        cancelOldAppNotifications().catch((error) => trackError(error, 'old_app_notifications'));
      },
      () => setUpgrade(false),
    );
  }, []);

  return upgrade;
}
