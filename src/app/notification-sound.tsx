import { useEffect } from 'react';
import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText, Card, Divider, ListRow, Screen } from '@/components/ui';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import { NOTIFICATION_SOUNDS, type NotificationSoundOption } from '@/lib/notificationSounds';
import { track } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';
import { playSoundPreview, stopSoundPreview } from '../../modules/sound-preview';
import { t } from '@/lib/i18n';

export default function NotificationSoundScreen() {
  const theme = useTheme();
  const notificationSound = useSettings((state) => state.notificationSound);
  const setNotificationSound = useSettings((state) => state.setNotificationSound);
  const markSoundPickerUsed = useSettings((state) => state.markSoundPickerUsed);
  useEffect(() => stopSoundPreview, []);
  useEffect(() => {
    markSoundPickerUsed();
  }, [markSoundPickerUsed]);

  const selectSound = (option: NotificationSoundOption) => {
    setNotificationSound(option.key);
    track('notification_sound_changed', { sound: option.key });
    if (option.previewName == null) {
      stopSoundPreview();
      return;
    }
    playSoundPreview(option.previewName);
  };

  return (
    <Screen scroll edges={[]}>
      <Card padding="sm" rounded="xl" style={{ marginTop: spacing.lg }}>
        {NOTIFICATION_SOUNDS.map((option, index) => (
          <View key={option.key}>
            {index > 0 && <Divider />}
            <ListRow
              title={option.label}
              subtitle={option.description}
              trailing={
                option.key === notificationSound ? (
                  <Icon name="check" size={22} color={theme.colors.primary} />
                ) : undefined
              }
              onPress={() => selectSound(option)}
              style={{ paddingHorizontal: spacing.md }}
            />
          </View>
        ))}
      </Card>
      <AppText
        size="xs"
        tone="textMuted"
        style={{ marginTop: spacing.sm, paddingHorizontal: spacing.md }}>
        {t('settings.theSoundPlaysWhen')}
      </AppText>
    </Screen>
  );
}
