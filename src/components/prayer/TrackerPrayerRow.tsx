import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText, PressableScale } from '@/components/ui';
import { PrayerCheck, STATUS_MARK_SIZE } from '@/components/prayer/PrayerStatusControl';
import { t } from '@/lib/i18n';
import type { TrackerRowState } from '@/lib/prayerLog';
import { useTheme } from '@/theme';
import { pressScale, radius, spacing } from '@/theme/tokens';

const ROW_MIN_HEIGHT = 64;
const BORDER_WIDTH = 1;

export type TrackerPrayerRowProps = {
  label: string;
  time: string;
  state: TrackerRowState;
  tappable: boolean;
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
        borderRadius: radius.xl,
        borderWidth: BORDER_WIDTH,
        borderStyle: upcoming ? 'dashed' : 'solid',
        borderColor: prayed ? theme.colors.primary : theme.colors.border,
        backgroundColor: prayed
          ? theme.colors.primarySoft
          : exempt
            ? theme.colors.surfaceSunken
            : upcoming
              ? 'transparent'
              : theme.colors.surface,
      }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          minHeight: ROW_MIN_HEIGHT,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderRadius: radius.xl - BORDER_WIDTH,
          borderWidth: BORDER_WIDTH,
          borderColor: prayed ? theme.colors.primary : 'transparent',
        }}>
        <View style={{ width: STATUS_MARK_SIZE, height: STATUS_MARK_SIZE }}>
          {exempt ? (
            <Icon name="minus-circle" size={STATUS_MARK_SIZE} color={theme.colors.textMuted} />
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
        {exempt && (
          <AppText size="xs" weight="medium" tone="textMuted" numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {t('prayer.exempt')}
          </AppText>
        )}
        <AppText
          tone={prayed ? 'textPrimary' : upcoming || exempt ? 'textMuted' : 'textSecondary'}
          tabular
          numberOfLines={1}
          maxFontSizeMultiplier={1.4}>
          {time}
        </AppText>
      </View>
    </PressableScale>
  );
}
