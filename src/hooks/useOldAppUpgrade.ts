import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, Paths } from 'expo-file-system';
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

const DEFAULTS_REPORTED_KEY = 'bonnetid-old-files-reported';

function listContainer(directory: Directory, prefix: string, depth: number, found: string[]) {
  for (const item of directory.list()) {
    if (found.length >= 120) return;
    const path = `${prefix}/${item.name}`;
    if (!(item instanceof Directory)) found.push(`${path} ${item.size}`);
    else if (depth === 0 || /Caches|SplashBoard|WebKit|\.expo-internal/.test(item.name)) found.push(`${path}/`);
    else listContainer(item, path, depth - 1, found);
  }
}

function containerFiles(): string {
  const found: string[] = [];
  try {
    listContainer(Paths.document.parentDirectory, '', 3, found);
  } catch (error) {
    found.push(`error ${String(error).slice(0, 200)}`);
  }
  return found.join('\n').slice(0, 6000);
}

function describeDefault(key: string, value: unknown): string {
  if (/token|pass|secret|auth|mail|user|name|phone/i.test(key)) return 'hidden';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'string') return value.length <= 8 ? value : `string(${value.length})`;
  return Array.isArray(value) ? `array(${value.length})` : typeof value;
}

async function reportOldAppDefaultsOnce() {
  if (!isIrnApp || Platform.OS !== 'ios') return;
  if ((await AsyncStorage.getItem(DEFAULTS_REPORTED_KEY)) === 'true') return;
  const stored: Record<string, unknown> = JSON.parse(readOwnDefaults() ?? '{}');
  const entries = Object.entries(stored)
    .filter(([key]) => !/^(EX|RCT|Apple|NS|WebKit|com\.apple|expo)/i.test(key))
    .map(([key, value]) => `${key}=${describeDefault(key, value)}`);
  track('old_app_defaults', {
    entries: entries.join('\n').slice(0, 6000),
    files: containerFiles(),
    storage_keys: (await AsyncStorage.getAllKeys()).join(',').slice(0, 2000),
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
