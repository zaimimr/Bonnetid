import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.sm,
        backgroundColor: theme.colors.surfaceSunken,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: spacing.md,
      }}>
      <Icon name="info" size={16} color={theme.colors.textMuted} style={{ marginTop: spacing.xxs }} />
      <AppText size="xs" tone="textSecondary" style={{ flex: 1 }}>
        {compact ? t('halal.disclaimerShort') : t('halal.disclaimer')}
      </AppText>
    </View>
  );
}
