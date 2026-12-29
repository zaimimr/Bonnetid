import { Pressable, View } from 'react-native';
import { AppText } from '@/components/ui';
import type { RamadanFasts } from '@/hooks/useRamadanFasts';
import type { FastDayState } from '@/lib/fastKaza';
import { t, tCount } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { opacity, radius, spacing } from '@/theme/tokens';

const COLUMNS = 7;
const CELL_HEIGHT = 40;
const DOT_SIZE = 8;

const STATE_LABEL: Record<FastDayState, 'tracker.fastDayFasted' | 'tracker.fastDayMissed' | 'tracker.fastDayUpcoming'> = {
  fasted: 'tracker.fastDayFasted',
  missed: 'tracker.fastDayMissed',
  upcoming: 'tracker.fastDayUpcoming',
};

export function RamadanFastGrid({ fasts }: { fasts: RamadanFasts }) {
  const theme = useTheme();
  const owed = useFastKaza((state) => state.kaza.owed);
  const toggleDay = useFastKaza((state) => state.toggleDay);
  const { days, hijriYear, todayIso } = fasts;

  if (days.length === 0) return null;

  const surface: Record<FastDayState, string> = {
    fasted: theme.colors.primarySoft,
    missed: theme.colors.noticeSoft,
    upcoming: 'transparent',
  };
  const ink: Record<FastDayState, string> = {
    fasted: theme.colors.onPrimarySoft,
    missed: theme.colors.onNoticeSoft,
    upcoming: theme.colors.textMuted,
  };
  const fasted = days.filter((day) => day.state === 'fasted').length;
  const missed = days.filter((day) => day.state === 'missed').length;

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -spacing.xxs }}>
        {days.map((day) => {
          const upcoming = day.state === 'upcoming';
          return (
            <View key={day.isoDate} style={{ width: `${100 / COLUMNS}%`, padding: spacing.xxs }}>
              <Pressable
                disabled={upcoming}
                onPress={() => toggleDay(day.isoDate, hijriYear)}
                accessibilityRole={upcoming ? undefined : 'button'}
                accessibilityLabel={t(STATE_LABEL[day.state], { day: day.day })}
                style={({ pressed }) => [
                  {
                    height: CELL_HEIGHT,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: radius.md,
                    backgroundColor: surface[day.state],
                    borderWidth: day.isoDate === todayIso ? 2 : upcoming ? 1 : 0,
                    borderColor: day.isoDate === todayIso ? theme.colors.primary : theme.colors.border,
                  },
                  pressed && { opacity: opacity.pressed },
                ]}>
                <AppText
                  size="sm"
                  weight="semibold"
                  color={ink[day.state]}
                  tabular
                  maxFontSizeMultiplier={1.2}>
                  {day.day}
                </AppText>
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xxs }}>
        <Legend color={theme.colors.primarySoft} label={`${t('tracker.fasted')} ${fasted}`} />
        <Legend color={theme.colors.noticeSoft} label={`${t('tracker.notFasted')} ${missed}`} />
      </View>
      {owed > 0 && (
        <AppText size="sm" tone="textSecondary">
          {tCount('tracker.fastsOwed', owed)}
        </AppText>
      )}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <View
        style={{ width: DOT_SIZE, height: DOT_SIZE, borderRadius: radius.full, backgroundColor: color }}
      />
      <AppText size="xs" tone="textMuted" tabular>
        {label}
      </AppText>
    </View>
  );
}
