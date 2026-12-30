import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const ICON_SIZE = 18;
const MIN_HEIGHT = 44;

export function FastedTodayDone() {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={t('tracker.fastedTodayDone')}
      style={{
        minHeight: MIN_HEIGHT,
        paddingVertical: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
      }}>
      <Icon name="check-circle" weight="fill" size={ICON_SIZE} color={theme.colors.primary} />
      <AppText weight="medium" tone="textSecondary">
        {t('tracker.fastedTodayDone')}
      </AppText>
    </View>
  );
}
