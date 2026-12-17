import { useEffect, useState } from 'react';
import { isIrnApp, isOldAppUpgrade } from '@/lib/appIdentity';
import { cancelOldAppNotifications } from '@/lib/notifications';
import { track, trackError } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';

export function useOldAppUpgrade(): boolean | null {
  const [upgrade, setUpgrade] = useState<boolean | null>(isIrnApp ? null : false);

  useEffect(() => {
    if (!isIrnApp) return;
    isOldAppUpgrade().then(
      (result) => {
        setUpgrade(result);
        if (!result) return;
        useSettings.getState().markUpgradeDetected();
        track('old_app_upgrade');
        cancelOldAppNotifications().catch((error) => trackError(error, 'old_app_notifications'));
      },
      () => setUpgrade(false),
    );
  }, []);

  return upgrade;
}
