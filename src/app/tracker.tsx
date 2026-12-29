import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from '@/components/icons';
import { AppText, Card, EmptyState, ErrorState, ListRow, Screen, Skeleton } from '@/components/ui';
import { PrayerActionButton, PrayerStatusMark } from '@/components/prayer/PrayerStatusControl';
import { SunnahRow } from '@/components/prayer/SunnahRow';
import { WeekOverview } from '@/components/prayer/WeekOverview';
import { useClock } from '@/hooks/useClock';
import { useActiveDayKeys } from '@/hooks/useActiveDay';
import { useEffectiveAsrMethod } from '@/hooks/useEffectiveAsrMethod';
import { usePrayerMonth, zoneFor } from '@/hooks/usePrayerMonth';
import { useFontScale } from '@/hooks/useFontScale';
import { useNow } from '@/hooks/useNow';
import { usePrayerMark } from '@/hooks/usePrayerMark';
import { usePrayerDay } from '@/hooks/usePrayerDay';
import { useRefresh } from '@/hooks/useRefresh';
import { formatGregorianLong } from '@/lib/hijri';
import { statusOf, weekColumns, weekDayKeys } from '@/lib/prayerLog';
import { buildDaySchedule } from '@/lib/prayerSchedule';
import { isoDateKey, todayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { hitSlop, opacity, radius, spacing } from '@/theme/tokens';
import { useOwedFasts } from '@/store/fastKaza';
import { usePrayerLog } from '@/store/prayerLog';
import { useSunnahLog } from '@/store/sunnahLog';
import { useActiveLocation } from '@/store/settings';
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
  const { isStacked } = useFontScale();
  const clock = useClock();
  const { todaySchedule, isLoading, isError, refetch } = usePrayerDay(now);
  const { refreshing, onRefresh } = useRefresh();

  const { isoDate: todayIso } = useActiveDayKeys(now);
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [openPrayer, setOpenPrayer] = useState<string | null>(null);
  const selected = selectedIso > todayIso ? todayIso : selectedIso;
  const isToday = selected === todayIso;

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
            setOpenPrayer(null);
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
                setOpenPrayer(null);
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
                setOpenPrayer(null);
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
            <Card padding="sm" rounded="xl">
              {schedule.map((entry, index) => {
                const status = statusOf(log, selected, entry.name);
                const started = !isToday || entry.date.getTime() <= now.getTime();
                const open = openPrayer === entry.name;
                return (
                  <View
                    key={entry.name}
                    style={{
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: theme.colors.border,
                    }}>
                    <Pressable
                      disabled={!started}
                      onPress={() => setOpenPrayer(open ? null : entry.name)}
                      accessibilityRole={started ? 'button' : undefined}
                      accessibilityLabel={
                        started
                          ? status === 'prayed'
                            ? t('tracker.markedAsPrayed', { label: entry.label })
                            : status === 'exempt'
                              ? `${entry.label}${t('prayer.separator')}${t('prayer.exempt')}`
                              : t('tracker.notMarked', { label: entry.label })
                          : undefined
                      }
                      accessibilityState={started ? { expanded: open } : undefined}
                      style={({ pressed }) => [
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: spacing.sm,
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.md,
                          minHeight: 52,
                        },
                        pressed && started && { opacity: opacity.pressed },
                      ]}>
                      <AppText
                        weight="medium"
                        tone={started ? 'textPrimary' : 'textMuted'}
                        numberOfLines={1}>
                        {entry.label}
                      </AppText>
                      {status === 'prayed' && <PrayerStatusMark label={entry.label} />}
                      {status === 'exempt' && (
                        <AppText size="sm" tone="textMuted" numberOfLines={1}>
                          {t('prayer.exempt')}
                        </AppText>
                      )}
                      <AppText
                        size={isStacked ? 'sm' : 'md'}
                        tone={started ? 'textSecondary' : 'textMuted'}
                        tabular
                        style={{ marginStart: 'auto' }}>
                        {clock(entry.time)}
                      </AppText>
                    </Pressable>
                    {started && open && (
                      <PrayerActionButton
                        label={entry.label}
                        marked={status === 'prayed'}
                        onPress={() => {
                          markPrayer(selected, entry.name, status === 'prayed' ? null : 'prayed');
                          setOpenPrayer(null);
                        }}
                      />
                    )}
                  </View>
                );
              })}
              {sunnahEnabled && <SunnahRow isoDate={selected} />}
            </Card>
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
