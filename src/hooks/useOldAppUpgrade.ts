import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isIrnApp, isOldAppUpgrade } from '@/lib/appIdentity';
import { cancelOldAppNotifications } from '@/lib/notifications';
import { track, trackError } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';
import { isTestFlight, readOwnDefaults } from '../../modules/prayer-widget';

function oldAppDefaultsKeys(): string {
  try {
    return Object.keys(JSON.parse(readOwnDefaults() ?? '{}')).sort().join(',').slice(0, 900);
  } catch {
    return '';
  }
}

const DEFAULTS_REPORTED_KEY = 'bonnetid-old-defaults-reported';

async function reportOldAppDefaultsOnce() {
  if (!isIrnApp || Platform.OS !== 'ios' || !isTestFlight()) return;
  if ((await AsyncStorage.getItem(DEFAULTS_REPORTED_KEY)) === 'true') return;
  const stored: Record<string, unknown> = JSON.parse(readOwnDefaults() ?? '{}');
  const entries = Object.entries(stored)
    .filter(([key]) => !/^(EX|RCT|Apple|NS|WebKit|com\.apple|expo)/i.test(key))
    .map(([key, value]) => `${key}=${JSON.stringify(value).slice(0, 120)}`);
  track('old_app_defaults', { entries: entries.join('\n').slice(0, 6000) });
  await AsyncStorage.setItem(DEFAULTS_REPORTED_KEY, 'true');
}

reportOldAppDefaultsOnce().catch((error) => trackError(error, 'old_app_defaults'));

export function useOldAppUpgrade(): boolean | null {
  const [upgrade, setUpgrade] = useState<boolean | null>(isIrnApp ? null : false);

  useEffect(() => {
    if (!isIrnApp) return;
    isOldAppUpgrade().then(
      (result) => {
        setUpgrade(result);
        if (!result) return;
        useSettings.getState().markUpgradeDetected();
        track('old_app_upgrade', { defaults_keys: oldAppDefaultsKeys() });
        cancelOldAppNotifications().catch((error) => trackError(error, 'old_app_notifications'));
      },
      () => setUpgrade(false),
    );
  }, []);

  return upgrade;
}
