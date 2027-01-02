import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from '@/components/icons';
import {
  AppText,
  Card,
  Divider,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
  type SegmentedOption,
} from '@/components/ui';
import { getNotificationSound } from '@/lib/notificationSounds';
import { bellMode, type BellMode } from '@/lib/prayerBell';
import { PRAYER_LABELS } from '@/lib/prayerSchedule';
import { track } from '@/lib/telemetry';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import { NOTIFIABLE_PRAYERS, useSettings } from '@/store/settings';
import { t } from '@/lib/i18n';

const BELL_OPTIONS: SegmentedOption<BellMode>[] = [
  { value: 'adhan', label: t('prayer.adhan') },
  { value: 'sound', label: t('prayer.bellModeSound') },
  { value: 'silent', label: t('prayer.bellModeSilent') },
];

export default function NotificationPrayersScreen() {
  const theme = useTheme();
  const router = useRouter();
  const notificationPrayers = useSettings((state) => state.notificationPrayers);
  const prayerSounds = useSettings((state) => state.notificationPrayerSounds);
  const setPrayerBell = useSettings((state) => state.setPrayerBell);
  const notificationSound = useSettings((state) => state.notificationSound);

  return (
    <Screen scroll edges={[]}>
      <SectionHeader title={t('settings.notifyFor')} style={{ marginTop: spacing.lg }} />
      <Card padding="sm" rounded="xl">
        {NOTIFIABLE_PRAYERS.map((prayer, index) => (
          <View key={prayer}>
            {index > 0 && <Divider />}
            <View style={{ padding: spacing.md, gap: spacing.sm }}>
              <AppText weight="medium">{PRAYER_LABELS[prayer]}</AppText>
              <SegmentedControl
                value={bellMode(
                  true,
                  notificationPrayers[prayer],
                  notificationSound,
                  prayerSounds[prayer],
                )}
                options={BELL_OPTIONS}
                onChange={(mode) => {
                  setPrayerBell(prayer, mode);
                  track('notification_prayer_toggled', {
                    prayer,
                    enabled: mode !== 'silent',
                    mode,
                    source: 'settings',
                  });
                }}
              />
            </View>
          </View>
        ))}
      </Card>

      <SectionHeader title={t('settings.sound')} style={{ marginTop: spacing.lg }} />
      <Card padding="sm" rounded="xl">
        <ListRow
          title={t('settings.notificationSound')}
          subtitle={getNotificationSound(notificationSound).label}
          leading={<Icon name="music-notes" size={20} color={theme.colors.primary} />}
          chevron
          onPress={() => router.push('/notification-sound')}
          style={{ paddingHorizontal: spacing.md }}
        />
      </Card>
    </Screen>
  );
}
