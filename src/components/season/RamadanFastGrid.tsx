import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from '@/components/ui';
import { dayAndMonth, type FastDayState, type RamadanFastDay } from '@/lib/fastKaza';
import { t } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { opacity, radius, spacing } from '@/theme/tokens';

const COLUMNS = 7;
const CELL_HEIGHT = 52;
const SWATCH_SIZE = 12;
const CHECK_SIZE = 12;
const CELL_FONT_SCALE = 1.2;

const STATE_LABEL = {
  fasted: 'tracker.fastDayFasted',
  notFasted: 'tracker.fastDayMissed',
  madeUp: 'tracker.fastDayMadeUp',
  upcoming: 'tracker.fastDayUpcoming',
} as const;

type StateColors = Record<FastDayState, { surface: string; ink: string; border: string }>;

function useStateColors(): StateColors {
  const theme = useTheme();
  return {
    fasted: {
      surface: theme.colors.surfaceSunken,
      ink: theme.colors.textSecondary,
      border: theme.colors.surfaceSunken,
    },
    notFasted: {
      surface: theme.colors.noticeSoft,
      ink: theme.colors.onNoticeSoft,
      border: theme.colors.notice,
    },
    madeUp: {
      surface: theme.colors.primarySoft,
      ink: theme.colors.onPrimarySoft,
      border: theme.colors.primarySoft,
    },
    upcoming: {
      surface: 'transparent',
      ink: theme.colors.textMuted,
      border: theme.colors.border,
    },
  };
}

export function RamadanFastGrid({ days, todayIso }: { days: RamadanFastDay[]; todayIso: string }) {
  const theme = useTheme();
  const colors = useStateColors();
  const toggleDay = useFastKaza((state) => state.toggleDay);

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -spacing.xxs }}>
        {days.map((day) => {
          const upcoming = day.state === 'upcoming';
          const today = day.isoDate === todayIso;
          const { surface, ink, border } = colors[day.state];
          return (
            <View key={day.isoDate} style={{ width: `${100 / COLUMNS}%`, padding: spacing.xxs }}>
              <Pressable
                disabled={upcoming}
                onPress={() => toggleDay(day.isoDate)}
                accessibilityRole="button"
                accessibilityState={{ disabled: upcoming }}
                accessibilityLabel={`${t(STATE_LABEL[day.state], { day: day.day })}, ${dayAndMonth(day.isoDate)}`}
                style={({ pressed }) => [
                  {
                    height: CELL_HEIGHT,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: radius.md,
                    backgroundColor: surface,
                    borderWidth: today ? 2 : 1,
                    borderColor: today ? theme.colors.primary : border,
                    opacity: upcoming ? opacity.disabled : 1,
                  },
                  pressed && { opacity: opacity.pressed },
                ]}>
                <AppText
                  size="md"
                  weight="semibold"
                  color={ink}
                  tabular
                  maxFontSizeMultiplier={CELL_FONT_SCALE}>
                  {day.day}
                </AppText>
                <AppText size="xs" color={ink} tabular maxFontSizeMultiplier={CELL_FONT_SCALE}>
                  {dayAndMonth(day.isoDate)}
                </AppText>
                {day.state === 'madeUp' && (
                  <View style={{ position: 'absolute', top: spacing.xxs, end: spacing.xxs }}>
                    <Icon name="check" size={CHECK_SIZE} color={theme.colors.primary} />
                  </View>
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs }}>
        <Legend colors={colors.fasted} label={t('tracker.fasted')} />
        <Legend colors={colors.notFasted} label={t('tracker.notFasted')} />
        <Legend colors={colors.madeUp} label={t('tracker.madeUp')} check />
      </View>
    </View>
  );
}

function Legend({
  colors,
  label,
  check = false,
}: {
  colors: StateColors[FastDayState];
  label: string;
  check?: boolean;
}) {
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
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        }}>
        {check && <Icon name="check" size={SWATCH_SIZE - 2} color={theme.colors.primary} />}
      </View>
      <AppText size="xs" tone="textMuted">
        {label}
      </AppText>
    </View>
  );
}
