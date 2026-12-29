import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from '@/components/ui';
import { useActiveDayKeys } from '@/hooks/useActiveDay';
import { isMissedDay } from '@/lib/fastKaza';
import { t } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { hitSlop, opacity, radius, spacing } from '@/theme/tokens';

export function MissedFastToggle({ now }: { now: Date }) {
  const theme = useTheme();
  const { isoDate } = useActiveDayKeys(now);
  const kaza = useFastKaza((state) => state.kaza);
  const markMissed = useFastKaza((state) => state.markMissed);
  const unmarkMissed = useFastKaza((state) => state.unmarkMissed);
  const missed = isMissedDay(kaza, isoDate);

  return (
    <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
      {missed ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Icon name="check" size={14} color={theme.colors.textMuted} />
          <AppText size="sm" tone="textSecondary" style={{ flex: 1 }}>
            {t('season.didNotFastToday')}
          </AppText>
          <Pressable
            onPress={() => unmarkMissed(isoDate)}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel={`${t('prayer.undo')}: ${t('season.didNotFastToday')}`}
            style={({ pressed }) => [
              {
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.xs,
                paddingHorizontal: spacing.md,
                borderRadius: radius.md,
                backgroundColor: theme.colors.surface,
                borderWidth: 1,
                borderColor: theme.colors.borderStrong,
              },
              pressed && { opacity: opacity.pressed },
            ]}>
            <Icon name="arrow-u-up-left" size={18} color={theme.colors.textSecondary} />
            <AppText size="sm" weight="semibold" tone="textSecondary" maxFontSizeMultiplier={1.4}>
              {t('prayer.undo')}
            </AppText>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => markMissed(isoDate)}
          hitSlop={hitSlop}
          accessibilityRole="button"
          style={({ pressed }) => [
            {
              minHeight: 44,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: spacing.lg,
              borderRadius: radius.md,
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.borderStrong,
            },
            pressed && { opacity: opacity.pressed },
          ]}>
          <AppText size="sm" weight="semibold" tone="textSecondary" maxFontSizeMultiplier={1.4}>
            {t('season.didNotFastToday')}
          </AppText>
        </Pressable>
      )}
      {kaza.owed > 0 && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
          <AppText size="sm" tone="textMuted">
            {t('tracker.fastsToMakeUp')}
          </AppText>
          <AppText size="sm" weight="semibold" tabular>
            {kaza.owed}
          </AppText>
        </View>
      )}
    </View>
  );
}
