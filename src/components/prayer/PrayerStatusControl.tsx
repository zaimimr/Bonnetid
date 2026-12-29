import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { t } from '@/lib/i18n';
import { AppText } from '@/components/ui';
import { useTheme } from '@/theme';
import { hitSlop, opacity, radius, spacing } from '@/theme/tokens';

export const STATUS_MARK_SIZE = 20;

export type PrayerStatusMarkProps = {
  label: string;
};

export function PrayerStatusMark({ label }: PrayerStatusMarkProps) {
  const theme = useTheme();

  return (
    <Icon
      name="check-circle"
      weight="fill"
      size={STATUS_MARK_SIZE}
      color={theme.colors.primary}
      accessibilityLabel={t('prayer.isMarkedAsPrayed', { label })}
    />
  );
}

export type PrayerActionButtonProps = {
  label: string;
  marked: boolean;
  onPress: () => void;
};

export function PrayerActionButton({ label, marked, onPress }: PrayerActionButtonProps) {
  const theme = useTheme();

  return (
    <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
      <Pressable
        onPress={onPress}
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel={
          marked
            ? t('prayer.removeTheMarkFor', { label })
            : t('prayer.markAsPrayed', { label })
        }
        style={({ pressed }) => [
          {
            minHeight: 44,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.xs,
            paddingHorizontal: spacing.lg,
            borderRadius: radius.md,
            backgroundColor: marked ? theme.colors.surface : theme.colors.primary,
            borderWidth: marked ? 1 : 0,
            borderColor: theme.colors.borderStrong,
          },
          pressed && { opacity: opacity.pressed },
        ]}>
        <Icon
          name={marked ? 'arrow-u-up-left' : 'check'}
          size={18}
          color={marked ? theme.colors.textSecondary : theme.colors.onPrimary}
        />
        <AppText
          size="sm"
          weight="semibold"
          color={marked ? theme.colors.textSecondary : theme.colors.onPrimary}
          maxFontSizeMultiplier={1.4}>
          {marked
            ? t('prayer.undo')
            : t('prayer.prayed')}
        </AppText>
      </Pressable>
    </View>
  );
}
