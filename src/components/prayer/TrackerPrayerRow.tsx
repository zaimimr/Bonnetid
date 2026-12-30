import { View } from 'react-native';
import { AppText, PressableScale } from '@/components/ui';
import { PrayerCheck, STATUS_MARK_SIZE } from '@/components/prayer/PrayerStatusControl';
import { t } from '@/lib/i18n';
import type { TrackerRowState } from '@/lib/prayerLog';
import { useTheme } from '@/theme';
import { pressScale, radius, spacing } from '@/theme/tokens';

export const EXEMPT_MARK_WIDTH = 76;
const ROW_MIN_HEIGHT = 64;

export type TrackerPrayerRowProps = {
  label: string;
  time: string;
  state: TrackerRowState;
  tappable: boolean;
  markWidth: number;
  onPress: () => void;
};

function describe(label: string, state: TrackerRowState): string {
  if (state === 'prayed') return t('tracker.markedAsPrayed', { label });
  if (state === 'exempt') return `${label}${t('prayer.separator')}${t('prayer.exempt')}`;
  if (state === 'upcoming') return `${label}${t('prayer.separator')}${t('prayer.notStarted')}`;
  return t('tracker.notMarked', { label });
}

export function TrackerPrayerRow({
  label,
  time,
  state,
  tappable,
  markWidth,
  onPress,
}: TrackerPrayerRowProps) {
  const theme = useTheme();
  const prayed = state === 'prayed';
  const exempt = state === 'exempt';
  const upcoming = state === 'upcoming';

  return (
    <PressableScale
      onPress={onPress}
      disabled={!tappable}
      scaleTo={pressScale.card}
      accessibilityRole="button"
      accessibilityLabel={describe(label, state)}
      accessibilityState={{ selected: prayed, disabled: !tappable }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        minHeight: ROW_MIN_HEIGHT,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        borderRadius: radius.xl,
        borderWidth: prayed ? 2 : 1,
        margin: prayed ? 0 : 1,
        borderColor: prayed ? theme.colors.primary : theme.colors.border,
        backgroundColor: prayed
          ? theme.colors.primarySoft
          : exempt
            ? theme.colors.surfaceSunken
            : theme.colors.surface,
      }}>
      <View style={{ width: markWidth, minHeight: STATUS_MARK_SIZE, justifyContent: 'center' }}>
        {exempt ? (
          <AppText size="xs" weight="medium" tone="textMuted" numberOfLines={2} maxFontSizeMultiplier={1.3}>
            {t('prayer.exempt')}
          </AppText>
        ) : (
          <PrayerCheck marked={prayed} muted={upcoming} />
        )}
      </View>
      <AppText
        size="lg"
        weight={prayed ? 'bold' : 'medium'}
        tone={prayed ? 'textPrimary' : exempt ? 'textSecondary' : upcoming ? 'textMuted' : 'textPrimary'}
        numberOfLines={2}
        style={{ flex: 1 }}>
        {label}
      </AppText>
      <AppText
        tone={prayed ? 'textPrimary' : upcoming || exempt ? 'textMuted' : 'textSecondary'}
        tabular
        numberOfLines={1}
        maxFontSizeMultiplier={1.4}>
        {time}
      </AppText>
    </PressableScale>
  );
}
