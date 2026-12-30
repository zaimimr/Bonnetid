import { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from '@/components/icons';
import { AppText, Button, Card, EmptyState, ErrorState, ListRow, Screen, Skeleton } from '@/components/ui';
import { STATUS_MARK_SIZE } from '@/components/prayer/PrayerStatusControl';
import { EXEMPT_MARK_WIDTH, TrackerPrayerRow } from '@/components/prayer/TrackerPrayerRow';
import { SunnahRow } from '@/components/prayer/SunnahRow';
import { WeekOverview } from '@/components/prayer/WeekOverview';
import { useClock } from '@/hooks/useClock';
import { useActiveDayKeys } from '@/hooks/useActiveDay';
import { useEffectiveAsrMethod } from '@/hooks/useEffectiveAsrMethod';
import { usePrayerMonth, zoneFor } from '@/hooks/usePrayerMonth';
import { useNow } from '@/hooks/useNow';
import { usePrayerMark } from '@/hooks/usePrayerMark';
import { usePrayerDay } from '@/hooks/usePrayerDay';
import { useRefresh } from '@/hooks/useRefresh';
import { formatGregorianLong } from '@/lib/hijri';
import {
  exemptOn,
  statusOf,
  trackerRowState,
  trackerRowTappable,
  weekColumns,
  weekDayKeys,
} from '@/lib/prayerLog';
import { buildDaySchedule } from '@/lib/prayerSchedule';
import { isoDateKey, todayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { hitSlop, opacity, radius, spacing } from '@/theme/tokens';
import { useOwedFasts } from '@/store/fastKaza';
import { usePrayerLog } from '@/store/prayerLog';
import { useSunnahLog } from '@/store/sunnahLog';
import { useActiveLocation, useExemptSince, useSettings } from '@/store/settings';
import { FeatureGate } from '@/components/FeatureGate';
import { isRTL, t, tCount } from '@/lib/i18n';

const MINUTE_MS = 60 * 1000;

function parseIso(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

function shiftIso(isoDate: string, days: number): string {
  const date = parseIso(isoDate);
  date.setDate(date.getDate() + days);
  return isoDateKey(date);
}

function TrackerScreen() {
  const now = useNow();
  const theme = useTheme();
  const router = useRouter();
  const owedFasts = useOwedFasts();
  const location = useActiveLocation();
  const asrMethod = useEffectiveAsrMethod();
  const zone = zoneFor(location);
  const log = usePrayerLog((state) => state.log);
  const markPrayer = usePrayerMark();
  const sunnahEnabled = useSunnahLog((state) => state.enabled);
  const exemptSince = useExemptSince();
  const setExemptSince = useSettings((state) => state.setExemptSince);
  const { fontScale } = useWindowDimensions();
  const clock = useClock();
  const { todaySchedule, isLoading, isError, refetch } = usePrayerDay(now);
  const { refreshing, onRefresh } = useRefresh();

  const { isoDate: todayIso } = useActiveDayKeys(now);
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const selected = selectedIso > todayIso ? todayIso : selectedIso;
  const isToday = selected === todayIso;
  const exemptDay = exemptOn(exemptSince, selected);

  const minute = Math.floor(now.getTime() / MINUTE_MS);
  const at = useMemo(() => new Date(minute * MINUTE_MS), [minute]);

  const selectedDate = useMemo(() => parseIso(selected), [selected]);
  const month = usePrayerMonth(location, selectedDate.getFullYear(), selectedDate.getMonth() + 1);
  const row = month.data?.find((day) => day.date === todayKey(selectedDate));

  const schedule = useMemo(() => {
    if (isToday) return todaySchedule.filter((entry) => entry.isPrayer);
    if (!row) return [];
    return buildDaySchedule(row, selectedDate, asrMethod, zone).filter((entry) => entry.isPrayer);
  }, [isToday, todaySchedule, row, selectedDate, asrMethod, zone]);

  const columns = useMemo(
    () => weekColumns(weekDayKeys(selectedDate), todayIso, todaySchedule, log, at),
    [selectedDate, todayIso, todaySchedule, log, at],
  );

  const hasExemptRow =
    exemptDay || schedule.some((entry) => statusOf(log, selected, entry.name) === 'exempt');
  const markWidth = hasExemptRow
    ? Math.round(EXEMPT_MARK_WIDTH * Math.min(Math.max(fontScale, 1), 1.3))
    : STATUS_MARK_SIZE;

  const dayLabel = isToday ? t('tracker.today') : formatGregorianLong(selectedDate);
  const loading = isLoading || (!isToday && month.isLoading);
  const failed = isError || (!isToday && month.isError);

  return (
    <Screen scroll edges={[]} refreshing={refreshing} onRefresh={onRefresh}>
      <View style={{ marginTop: spacing.lg, gap: spacing.lg }}>
        <Card padding="sm" rounded="xl">
          <ListRow
            title={t('tracker.fasting')}
            leading={<Icon name="lantern" size={20} color={theme.colors.primary} />}
            trailing={
              owedFasts > 0 ? (
                <AppText size="sm" tone="textMuted" tabular>
                  {tCount('tracker.daysOwed', owedFasts)}
                </AppText>
              ) : undefined
            }
            onPress={() => router.push('/fasting')}
            chevron
            style={{ paddingHorizontal: spacing.md }}
          />
        </Card>
        <WeekOverview
          columns={columns}
          selectedIso={selected}
          onSelect={(isoDate) => {
                        setSelectedIso(isoDate);
          }}
        />

        <View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              marginBottom: spacing.sm,
            }}>
            <DayArrow
              direction="back"
              onPress={() => {
                                setSelectedIso(shiftIso(selected, -1));
              }}
              disabled={false}
            />
            <AppText weight="semibold" align="center" style={{ flex: 1 }} numberOfLines={1}>
              {dayLabel}
            </AppText>
            <DayArrow
              direction="forward"
              onPress={() => {
                                setSelectedIso(shiftIso(selected, 1));
              }}
              disabled={isToday}
            />
          </View>

          {loading && <Skeleton height={240} rounded="xl" />}
          {!loading && failed && <ErrorState onRetry={refetch} />}
          {!loading && !failed && schedule.length === 0 && (
            <EmptyState message={t('tracker.noPrayerTimesFor')} icon="clock" />
          )}

          {!loading && !failed && schedule.length > 0 && (
            <View style={{ gap: spacing.sm }}>
              {exemptDay && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingStart: spacing.lg,
                    minHeight: 44,
                  }}>
                  <AppText weight="semibold" tone="textSecondary" style={{ flex: 1 }}>
                    {t('settings.exemptFromPrayer')}
                  </AppText>
                  <Button
                    label={t('settings.turnOff')}
                    variant="secondary"
                    size="sm"
                    onPress={() => setExemptSince(null)}
                  />
                </View>
              )}
              {schedule.map((entry) => {
                const status = statusOf(log, selected, entry.name);
                const started = !isToday || entry.date.getTime() <= now.getTime();
                const state = trackerRowState(status, started, exemptDay);
                return (
                  <TrackerPrayerRow
                    key={entry.name}
                    label={entry.label}
                    time={clock(entry.time)}
                    state={state}
                    tappable={trackerRowTappable(state, exemptDay)}
                    markWidth={markWidth}
                    onPress={() =>
                      markPrayer(selected, entry.name, state === 'prayed' ? null : 'prayed')
                    }
                  />
                );
              })}
              {sunnahEnabled && !exemptDay && <SunnahRow isoDate={selected} />}
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
}

function DayArrow({
  direction,
  onPress,
  disabled,
}: {
  direction: 'back' | 'forward';
  onPress: () => void;
  disabled: boolean;
}) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={direction === 'back' ? t('tracker.previousDay') : t('tracker.nextDay')}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          width: 40,
          height: 40,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.surfaceSunken,
          opacity: disabled ? opacity.disabled : 1,
        },
        pressed && !disabled && { opacity: opacity.pressed },
      ]}>
      <Icon
        name={(direction === 'back') !== isRTL() ? 'caret-left' : 'caret-right'}
        size={20}
        color={theme.colors.textSecondary}
      />
    </Pressable>
  );
}

export default function TrackerScreenRoute() {
  return (
    <FeatureGate flag="prayer-tracker">
      <TrackerScreen />
    </FeatureGate>
  );
}
