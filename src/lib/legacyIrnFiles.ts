import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { readLegacyIrnSettings } from '../../modules/prayer-widget';
import { isIrnApp } from './appIdentity';
import { bytesFromBase64, parseFlatBinaryPlist } from './binaryPlist';
import { legacyIosPrefill, legacyPrefill, type LegacyPrefill } from './legacyIrnSettings';

let iosPrefill: LegacyPrefill | null = null;
let iosLoad: Promise<LegacyPrefill | null> | null = null;

async function readIosPrefill(): Promise<LegacyPrefill | null> {
  const prefs = new File(Paths.document.parentDirectory, 'Library', 'Preferences', 'irn1.plist');
  if (!prefs.exists || prefs.size > 16 * 1024) return null;
  const parsed = parseFlatBinaryPlist(bytesFromBase64(await prefs.base64()));
  return parsed ? legacyIosPrefill(parsed) : null;
}

export function loadLegacyIosPrefill(): Promise<LegacyPrefill | null> {
  if (!isIrnApp || Platform.OS !== 'ios') return Promise.resolve(null);
  iosLoad ??= readIosPrefill().then(
    (prefill) => (iosPrefill = prefill),
    () => null,
  );
  return iosLoad;
}

export function readLegacyPrefill(): LegacyPrefill | null {
  if (!isIrnApp) return null;
  const legacy = readLegacyIrnSettings();
  return legacy ? legacyPrefill(legacy) : iosPrefill;
}
