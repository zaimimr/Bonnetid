import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from '@/components/ui';
import type { HalalVerdict } from '@/lib/halalVerdict';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { verdictStyle } from './verdictStyle';

export function VerdictBadge({ verdict }: { verdict: HalalVerdict }) {
  const theme = useTheme();
  const style = verdictStyle(theme, verdict);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        backgroundColor: style.surface,
        borderRadius: radius.full,
        paddingVertical: spacing.xxs,
        paddingHorizontal: spacing.sm,
        alignSelf: 'flex-start',
      }}>
      <Icon name={style.icon} size={14} color={style.onSurface} />
      <AppText size="xs" weight="semibold" color={style.onSurface}>
        {t(`halal.verdict.${verdict}.title`)}
      </AppText>
    </View>
  );
}
