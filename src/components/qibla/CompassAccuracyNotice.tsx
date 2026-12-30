import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export function CompassAccuracyNotice() {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={{
        marginTop: spacing.lg,
        backgroundColor: theme.colors.noticeSoft,
        borderRadius: radius.lg,
        padding: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
      }}>
      <Icon name="warning-circle" size={24} color={theme.colors.onNoticeSoft} />
      <View style={{ flex: 1 }}>
        <AppText weight="semibold" style={{ color: theme.colors.onNoticeSoft }}>
          {t('qibla.compassInaccurateTitle')}
        </AppText>
        <AppText size="sm" style={{ color: theme.colors.onNoticeSoft }}>
          {t('qibla.compassInaccurateBody')}
        </AppText>
      </View>
    </View>
  );
}

export function CompassWaitingNotice() {
  const theme = useTheme();
  return (
    <View
      style={{
        marginTop: spacing.lg,
        backgroundColor: theme.colors.surfaceSunken,
        borderRadius: radius.lg,
        padding: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
      }}>
      <Icon name="compass" size={24} color={theme.colors.textMuted} />
      <AppText size="sm" tone="textSecondary" style={{ flex: 1 }}>
        {t('qibla.waitingForTheCompass')}
      </AppText>
    </View>
  );
}
