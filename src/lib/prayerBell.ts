import type { NotificationSoundKey } from './notificationSounds.ts';

export type BellMode = 'adhan' | 'sound' | 'silent';

export type PrayerSoundChoice = Exclude<BellMode, 'silent'>;

function soundChoice(
  globalSound: NotificationSoundKey,
  choice: PrayerSoundChoice | undefined,
): PrayerSoundChoice {
  return choice ?? (globalSound === 'default' ? 'sound' : 'adhan');
}

export function bellMode(
  notificationsEnabled: boolean,
  prayerEnabled: boolean,
  globalSound: NotificationSoundKey,
  choice: PrayerSoundChoice | undefined,
): BellMode {
  if (!notificationsEnabled || !prayerEnabled) return 'silent';
  return soundChoice(globalSound, choice);
}

export function prayerSoundKey(
  globalSound: NotificationSoundKey,
  choice: PrayerSoundChoice | undefined,
): NotificationSoundKey {
  if (soundChoice(globalSound, choice) === 'sound') return 'default';
  return globalSound === 'default' ? 'adhan' : globalSound;
}
