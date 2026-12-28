import { Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Icon, type IconName } from '@/components/icons';
import { t } from '@/lib/i18n';
import { bellMode, nextBellMode, type BellMode } from '@/lib/prayerBell';
import { track } from '@/lib/telemetry';
import { useSettings, type NotifiablePrayer } from '@/store/settings';
import { useTheme } from '@/theme';
import { hitSlop, opacity } from '@/theme/tokens';

export const BELL_SIZE = 22;

const BELL_ICONS: Record<BellMode, IconName> = {
  adhan: 'bell-simple-ringing',
  sound: 'bell-simple',
  silent: 'bell-simple-slash',
};

export type PrayerBellProps = {
  prayer: NotifiablePrayer;
  label: string;
  onOpenSettings: () => void;
};

export function PrayerBell({ prayer, label, onOpenSettings }: PrayerBellProps) {
  const theme = useTheme();
  const notificationsEnabled = useSettings((state) => state.notificationsEnabled);
  const prayerEnabled = useSettings((state) => state.notificationPrayers[prayer]);
  const globalSound = useSettings((state) => state.notificationSound);
  const choice = useSettings((state) => state.notificationPrayerSounds[prayer]);
  const setPrayerBell = useSettings((state) => state.setPrayerBell);
  const mode = bellMode(notificationsEnabled, prayerEnabled, globalSound, choice);
  const labels: Record<BellMode, string> = {
    adhan: t('prayer.bellAdhan', { label }),
    sound: t('prayer.bellSound', { label }),
    silent: t('prayer.bellSilent', { label }),
  };
  const colors: Record<BellMode, string> = {
    adhan: theme.colors.primary,
    sound: theme.colors.textSecondary,
    silent: theme.colors.textMuted,
  };

  return (
    <Pressable
      onPress={() => {
        if (!notificationsEnabled) {
          onOpenSettings();
          return;
        }
        const next = nextBellMode(mode);
        setPrayerBell(prayer, next);
        Haptics.selectionAsync().catch(() => {});
        track('notification_prayer_toggled', {
          prayer,
          enabled: next !== 'silent',
          mode: next,
          source: 'home',
        });
      }}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={labels[mode]}
      style={({ pressed }) => pressed && { opacity: opacity.pressed }}>
      <Icon name={BELL_ICONS[mode]} size={BELL_SIZE} color={colors[mode]} />
    </Pressable>
  );
}
