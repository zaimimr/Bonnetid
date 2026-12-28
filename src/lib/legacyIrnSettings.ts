import type { LegacyIrnSettings } from '../../modules/prayer-widget/index.ts';
import type { Mosque } from '../api/types.ts';
import type {
  AsrMethodPreference,
  NotifiablePrayer,
  PrayerSoundChoices,
  SavedMosque,
} from '../store/settings.ts';
import type { PlistValue } from './binaryPlist.ts';
import { legacyLocationIso } from './legacyIrnLocations.ts';
import type { NotificationSoundKey } from './notificationSounds.ts';

const PRAYERS: NotifiablePrayer[] = ['fajr', 'duhr', 'asr', 'maghrib', 'isha'];

export type LegacyPrefill = {
  locationIso: string | null;
  mosqueOrgNr: string | null;
  asrMethod: AsrMethodPreference;
  notificationsEnabled: boolean;
  notificationPrayers: Record<NotifiablePrayer, boolean> | null;
  notificationSound: NotificationSoundKey | null;
  notificationPrayerSounds: PrayerSoundChoices;
};

export function legacyPrefill(legacy: LegacyIrnSettings): LegacyPrefill {
  const modes = PRAYERS.map((prayer) => legacy.adhan[prayer]);
  const enabled = modes.some((mode) => mode !== 'off');
  const notificationPrayers = Object.fromEntries(
    PRAYERS.map((prayer) => [prayer, legacy.adhan[prayer] !== 'off']),
  ) as Record<NotifiablePrayer, boolean>;

  return {
    locationIso: legacy.locationIso,
    mosqueOrgNr: legacy.mosqueOrgNr,
    asrMethod: legacy.asrMethod,
    notificationsEnabled: enabled,
    notificationPrayers: enabled ? notificationPrayers : null,
    notificationSound: modes.includes('adhan') ? 'adhan' : modes.includes('beep') ? 'default' : null,
    notificationPrayerSounds: Object.fromEntries(
      PRAYERS.filter((prayer) => legacy.adhan[prayer] !== 'off').map((prayer) => [
        prayer,
        legacy.adhan[prayer] === 'adhan' ? 'adhan' : 'sound',
      ]),
    ),
  };
}

const IOS_PRAYER_KEYS: Record<NotifiablePrayer, string> = {
  fajr: 'fajr',
  duhr: 'dhuhr',
  asr: 'asr',
  maghrib: 'maghrib',
  isha: 'isha',
};

export function legacyIosPrefill(prefs: Record<string, PlistValue>): LegacyPrefill {
  const notificationPrayers = Object.fromEntries(
    PRAYERS.map((prayer) => [prayer, prefs[IOS_PRAYER_KEYS[prayer]] !== 0]),
  ) as Record<NotifiablePrayer, boolean>;
  const enabled = PRAYERS.some((prayer) => notificationPrayers[prayer]);

  return {
    locationIso: legacyLocationIso(prefs.location),
    mosqueOrgNr: typeof prefs.mosque === 'string' && prefs.mosque !== '' ? prefs.mosque : null,
    asrMethod: 'irn',
    notificationsEnabled: enabled,
    notificationPrayers: enabled ? notificationPrayers : null,
    notificationSound: null,
    notificationPrayerSounds: {},
  };
}

export function findLegacyLocation<T extends { iso: string }>(
  locations: readonly T[] | undefined,
  iso: string | null,
): T | null {
  if (!iso || !locations) return null;
  return locations.find((location) => location.iso === iso) ?? null;
}

export function findLegacyMosque(
  mosques: readonly Pick<Mosque, 'org_nr' | 'name'>[] | undefined,
  orgNr: string | null,
): SavedMosque | null {
  if (!orgNr || !mosques) return null;
  const mosque = mosques.find((candidate) => candidate.org_nr === orgNr);
  return mosque ? { orgNr: mosque.org_nr, name: mosque.name } : null;
}
