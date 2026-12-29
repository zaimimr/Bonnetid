import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from '@/components/ui';
import { scaleWidth, useFontScale } from '@/hooks/useFontScale';
import { useResponsive } from '@/hooks/useResponsive';
import {
  dayAndMonth,
  weekdayIndex,
  type FastDayState,
  type RamadanFastDay,
} from '@/lib/fastKaza';
import { language, t } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { opacity, radius, spacing } from '@/theme/tokens';

const WEEKDAY_LABELS = t('calendar.weekdayLabels', { returnObjects: true });
const CELL_WIDTH = '14.28%';
const CELL_HEIGHT = 56;
const DAY_HEIGHT = 48;
const DAY_WIDTH = 40;
const WIDE_DAY_WIDTH = 56;
const MAX_GRID_FONT_SCALE = 1.25;
const CHECK_SIZE = 16;
const CHECK_OFFSET = -5;
const SWATCH_SIZE = 14;
const SWATCH_CHECK_SIZE = 10;

const STATE_LABEL = {
  fasted: 'tracker.fastDayFasted',
  notFasted: 'tracker.fastDayMissed',
  madeUp: 'tracker.fastDayMadeUp',
  upcoming: 'tracker.fastDayUpcoming',
} as const;

type StateColors = Record<FastDayState, { surface: string; ink: string; detail: string }>;

function useStateColors(): StateColors {
  const theme = useTheme();
  return {
    fasted: {
      surface: theme.colors.surface,
      ink: theme.colors.textPrimary,
      detail: theme.colors.textMuted,
    },
    notFasted: {
      surface: theme.colors.accent,
      ink: theme.colors.onAccent,
      detail: theme.colors.onAccent,
    },
    madeUp: {
      surface: theme.colors.primarySoft,
      ink: theme.colors.onPrimarySoft,
      detail: theme.colors.onPrimarySoft,
    },
    upcoming: {
      surface: theme.colors.surface,
      ink: theme.colors.textMuted,
      detail: theme.colors.textMuted,
    },
  };
}

export function RamadanFastGrid({ days, todayIso }: { days: RamadanFastDay[]; todayIso: string }) {
  const theme = useTheme();
  const colors = useStateColors();
  const { scale } = useFontScale();
  const { isWide } = useResponsive();
  const toggleDay = useFastKaza((state) => state.toggleDay);
  const gridScale = Math.min(scale, MAX_GRID_FONT_SCALE);
  const dayWidth = scaleWidth(isWide ? WIDE_DAY_WIDTH : DAY_WIDTH, gridScale);
  const dayHeight = scaleWidth(DAY_HEIGHT, gridScale);
  const cellHeight = scaleWidth(CELL_HEIGHT, gridScale);
  const leadingBlanks = days.length > 0 ? weekdayIndex(days[0].isoDate) : 0;
  const lang = language();

  return (
    <View>
      <AppText size="sm" tone="textMuted" style={{ marginBottom: spacing.md }}>
        {t('tracker.tapDaysNotFasted')}
      </AppText>

      <View style={{ flexDirection: 'row' }}>
        {WEEKDAY_LABELS.map((label) => (
          <AppText
            key={label}
            size="xs"
            weight="medium"
            tone="textMuted"
            align="center"
            maxFontSizeMultiplier={MAX_GRID_FONT_SCALE}
            numberOfLines={1}
            style={{ flex: 1 }}>
            {label}
          </AppText>
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm }}>
        {Array.from({ length: leadingBlanks }, (_, index) => (
          <View key={`blank-${index}`} style={{ width: CELL_WIDTH, height: cellHeight }} />
        ))}
        {days.map((day) => {
          const upcoming = day.state === 'upcoming';
          const today = day.isoDate === todayIso;
          const { surface, ink, detail } = colors[day.state];
          const date = dayAndMonth(day.isoDate, lang);
          return (
            <Pressable
              key={day.isoDate}
              disabled={upcoming}
              onPress={() => toggleDay(day.isoDate)}
              accessibilityRole="button"
              accessibilityState={{ disabled: upcoming, selected: today }}
              accessibilityLabel={`${t(STATE_LABEL[day.state], { day: day.day })}${t('prayer.separator')}${date}`}
              style={({ pressed }) => [
                {
                  width: CELL_WIDTH,
                  height: cellHeight,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                pressed && { opacity: opacity.pressed },
              ]}>
              <View
                style={{
                  width: dayWidth,
                  height: dayHeight,
                  borderRadius: radius.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: surface,
                  borderWidth: 2,
                  borderColor: today ? theme.colors.primary : surface,
                }}>
                <AppText
                  size="md"
                  weight={upcoming ? 'regular' : 'semibold'}
                  color={ink}
                  tabular
                  maxFontSizeMultiplier={MAX_GRID_FONT_SCALE}>
                  {day.day}
                </AppText>
                <AppText
                  size="xs"
                  color={detail}
                  tabular
                  numberOfLines={1}
                  maxFontSizeMultiplier={MAX_GRID_FONT_SCALE}>
                  {date}
                </AppText>
                {day.state === 'madeUp' && (
                  <View
                    style={{
                      position: 'absolute',
                      top: CHECK_OFFSET,
                      end: CHECK_OFFSET,
                      borderRadius: radius.full,
                      backgroundColor: theme.colors.surface,
                    }}>
                    <Icon
                      name="check-circle"
                      weight="fill"
                      size={CHECK_SIZE}
                      color={theme.colors.primary}
                    />
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: spacing.lg,
          rowGap: spacing.xs,
          marginTop: spacing.md,
        }}>
        <Legend color={colors.fasted.surface} label={t('tracker.fasted')} />
        <Legend color={colors.notFasted.surface} label={t('tracker.notFasted')} />
        <Legend color={colors.madeUp.surface} label={t('tracker.madeUp')} check />
      </View>
    </View>
  );
}

function Legend({ color, label, check = false }: { color: string; label: string; check?: boolean }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <View
        style={{
          width: SWATCH_SIZE,
          height: SWATCH_SIZE,
          borderRadius: radius.sm / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: color,
          borderWidth: 1,
          borderColor: color === theme.colors.surface ? theme.colors.borderStrong : color,
        }}>
        {check && <Icon name="check" size={SWATCH_CHECK_SIZE} color={theme.colors.primary} />}
      </View>
      <AppText size="xs" tone="textMuted">
        {label}
      </AppText>
    </View>
  );
}
