import { View } from 'react-native';
import { t } from '@/lib/i18n';
import { AppText, Card } from '@/components/ui';
import { DuaLink } from '@/components/duas/DuaLink';
import { FastedTodayRow } from '@/components/season/FastedTodayRow';
import { SeasonCountdownCard } from '@/components/season/SeasonCountdownCard';
import { useClock } from '@/hooks/useClock';
import { useFontScale } from '@/hooks/useFontScale';
import { usePrayerDay } from '@/hooks/usePrayerDay';
import { useRamadanFasts } from '@/hooks/useRamadanFasts';
import type { SeasonStatus } from '@/lib/hijriSeason';
import type { PrayerEntry } from '@/lib/prayerSchedule';
import { DUA_LINKS } from '@/lib/duas';
import { fastingProgress, ramadanCountdown, ramadanCountdownText } from '@/lib/ramadan';
import { formatDurationShort } from '@/lib/time';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const TRACK_HEIGHT = 6;

function entryFor(schedule: PrayerEntry[], name: PrayerEntry['name']): PrayerEntry | null {
  return schedule.find((entry) => entry.name === name) ?? null;
}

export type RamadanCardProps = {
  now: Date;
  status: SeasonStatus;
};

export function RamadanCard({ now, status }: RamadanCardProps) {
  const { todaySchedule, tomorrowSchedule } = usePrayerDay(now);

  if (!status.isActive) {
    return (
      <SeasonCountdownCard
        text={ramadanCountdownText(status.daysUntilStart ?? 0)}
        hijriYear={status.hijriYear}
      />
    );
  }

  return (
    <FastingDayCard
      now={now}
      dayOfRamadan={status.dayOfSeason}
      hijriYear={status.hijriYear}
      fajr={entryFor(todaySchedule, 'fajr')}
      maghrib={entryFor(todaySchedule, 'maghrib')}
      tomorrowFajr={entryFor(tomorrowSchedule, 'fajr')}
    />
  );
}

type FastingDayCardProps = {
  now: Date;
  dayOfRamadan: number | null;
  hijriYear: number | null;
  fajr: PrayerEntry | null;
  maghrib: PrayerEntry | null;
  tomorrowFajr: PrayerEntry | null;
};

function FastingDayCard({
  now,
  dayOfRamadan,
  hijriYear,
  fajr,
  maghrib,
  tomorrowFajr,
}: FastingDayCardProps) {
  const theme = useTheme();
  const { isStacked } = useFontScale();
  const fasts = useRamadanFasts(now);

  const countdown = ramadanCountdown(
    now,
    fajr?.date ?? null,
    maghrib?.date ?? null,
    tomorrowFajr?.date ?? null,
  );
  const progress = fajr && maghrib ? fastingProgress(now, fajr.date, maghrib.date) : null;

  return (
    <Card rounded="xl" padding="lg">
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          columnGap: spacing.md,
          rowGap: spacing.xxs,
        }}>
        <AppText weight="semibold">
          {dayOfRamadan != null
            ? t('season.ramadanDay', { dayOfRamadan })
            : t('season.ramadan')}
        </AppText>
        {hijriYear != null && (
          <AppText size="sm" tone="textMuted" tabular>
            {hijriYear}
          </AppText>
        )}
      </View>

      {fajr && maghrib && (
        <View
          style={{
            marginTop: spacing.md,
            flexDirection: isStacked ? 'column' : 'row',
            justifyContent: 'space-between',
            alignItems: isStacked ? 'flex-start' : 'flex-end',
            gap: isStacked ? spacing.sm : spacing.lg,
          }}>
          <FastingBoundary
            label={t('season.suhoorEnds')}
            time={fajr.time}
            stacked={isStacked}
          />
          <FastingBoundary
            label={t('season.iftar')}
            time={maghrib.time}
            stacked={isStacked}
            alignEnd={!isStacked}
          />
        </View>
      )}

      {progress != null && (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={t('season.theFastFromFajr')}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
          style={{
            marginTop: spacing.md,
            height: TRACK_HEIGHT,
            borderRadius: radius.full,
            backgroundColor: theme.colors.surfaceSunken,
            overflow: 'hidden',
          }}>
          <View
            style={{
              width: `${progress * 100}%`,
              height: '100%',
              borderRadius: radius.full,
              backgroundColor: theme.colors.primary,
            }}
          />
        </View>
      )}

      {countdown && (
        <AppText
          size="sm"
          weight="medium"
          tone="textSecondary"
          tabular
          style={{ marginTop: spacing.sm }}>
          {t('season.in', { label: countdown.label, value: formatDurationShort(countdown.target.getTime() - now.getTime()) })}
        </AppText>
      )}

      <View style={{ marginTop: spacing.md }}>
        <FastedTodayRow todayIso={fasts.todayIso} />
      </View>

      <DuaLink duaId={DUA_LINKS.iftar} label={t('season.duaAtIftar')} />
    </Card>
  );
}

function FastingBoundary({
  label,
  time,
  stacked,
  alignEnd = false,
}: {
  label: string;
  time: string;
  stacked: boolean;
  alignEnd?: boolean;
}) {
  const clock = useClock();
  if (stacked) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs }}>
        <AppText size="xs" tone="textMuted">
          {label}
        </AppText>
        <AppText size="lg" weight="semibold" tabular>
          {clock(time)}
        </AppText>
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.xxs, alignItems: alignEnd ? 'flex-end' : 'flex-start' }}>
      <AppText size="xs" tone="textMuted">
        {label}
      </AppText>
      <AppText size="xl" weight="semibold" tabular>
        {clock(time)}
      </AppText>
    </View>
  );
}
