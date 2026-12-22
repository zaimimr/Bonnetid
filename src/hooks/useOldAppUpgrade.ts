import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { isIrnApp, isOldAppUpgrade } from '@/lib/appIdentity';
import { cancelOldAppNotifications } from '@/lib/notifications';
import { track, trackError } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';
import { readOwnDefaults } from '../../modules/prayer-widget';

function oldAppDefaultsKeys(): string {
  try {
    return Object.keys(JSON.parse(readOwnDefaults() ?? '{}')).sort().join(',').slice(0, 900);
  } catch {
    return '';
  }
}

const DEFAULTS_REPORTED_KEY = 'bonnetid-old-format-reported';

async function reportOldAppDefaultsOnce() {
  if (!isIrnApp || Platform.OS !== 'ios') return;
  if ((await AsyncStorage.getItem(DEFAULTS_REPORTED_KEY)) === 'true') return;
  const location = new File(Paths.document, 'prayertimes', 'location.json');
  if (!location.exists) return;
  const locations = new File(Paths.document, 'prayertimes', 'locations.json');
  const prefs = new File(Paths.document.parentDirectory, 'Library', 'Preferences', 'irn1.plist');
  track('old_app_defaults', {
    location: location.textSync().slice(0, 400),
    locations: locations.exists ? locations.textSync().slice(0, 700) : '',
    prefs: prefs.exists && prefs.size < 4000 ? await prefs.base64() : '',
  });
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
