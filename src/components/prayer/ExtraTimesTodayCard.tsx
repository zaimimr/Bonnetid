import { useMemo } from 'react';
import { View } from 'react-native';
import type { PrayerDay } from '@/api/types';
import { Icon, type IconName } from '@/components/icons';
import { AppText, Card, SectionHeader } from '@/components/ui';
import { useClock, useClockStyle } from '@/hooks/useClock';
import { useFontScale } from '@/hooks/useFontScale';
import { useOptInFeature } from '@/hooks/useFeature';
import { displayClockRange, type ClockStyle } from '@/lib/clock';
import { activeDayMoment, buildDayMoments, type DayMomentName } from '@/lib/extraTimes';
import { t } from '@/lib/i18n';
import type { PrayerTimeZone } from '@/lib/time';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const ICONS: Record<DayMomentName, IconName> = {
  'sunrise-forbidden': 'minus-circle',
  ishraq: 'sunrise',
  duha: 'sun',
  'zawal-forbidden': 'minus-circle',
  'sunset-forbidden': 'minus-circle',
  midnight: 'moon',
  tahajjud: 'star',
};

function momentLabel(name: DayMomentName): string {
  switch (name) {
    case 'sunrise-forbidden':
      return t('prayer.extra.afterFajr');
    case 'ishraq':
      return t('prayer.extra.ishraq');
    case 'duha':
      return t('prayer.duha');
    case 'zawal-forbidden':
      return t('prayer.extra.zawal');
    case 'sunset-forbidden':
      return t('prayer.extra.beforeMaghrib');
    case 'midnight':
      return t('prayer.midnight');
    case 'tahajjud':
      return t('prayer.tahajjud');
  }
}

function rangeParts(start: string, end: string | null, style: ClockStyle): string[] {
  const [from, to] = displayClockRange(start, end, style);
  return [from, '–', to];
}

function previousDate(date: Date): Date {
  const result = new Date(date);
  result.setDate(result.getDate() - 1);
  return result;
}

export type ExtraTimesTodayCardProps = {
  day: PrayerDay | undefined;
  previousDay: PrayerDay | undefined;
  nextDay: PrayerDay | undefined;
  date: Date;
  zone: PrayerTimeZone;
  now: Date;
  irnTimes: boolean;
  onPress?: () => void;
};

export function ExtraTimesTodayCard({
  day,
  previousDay,
  nextDay,
  date,
  zone,
  now,
  irnTimes,
  onPress,
}: ExtraTimesTodayCardProps) {
  const theme = useTheme();
  const clock = useClock();
  const clockStyle = useClockStyle();
  const { isStacked } = useFontScale();
  const forbidden = useOptInFeature('forbidden-times') && irnTimes;

  const today = useMemo(
    () => (day ? buildDayMoments(day, date, zone, nextDay, { forbidden }) : []),
    [day, date, zone, nextDay, forbidden],
  );
  const yesterday = useMemo(
    () =>
      previousDay ? buildDayMoments(previousDay, previousDate(date), zone, day, { forbidden }) : [],
    [previousDay, date, zone, day, forbidden],
  );

  if (today.length === 0) return null;

  const active = activeDayMoment([...yesterday, ...today], now);

  return (
    <View>
      <SectionHeader title={t('prayer.extra.title')} />
      <Card padding="sm" rounded="xl" onPress={onPress}>
        {active && (
          <View
            style={{
              gap: spacing.xxs,
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.md,
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.border,
            }}>
            <AppText size="xl" weight="bold" heading>
              {active.forbidden ? t('prayer.extra.forbidden') : momentLabel(active.name)}
            </AppText>
            <AppText size="sm" tone="textSecondary" tabular>
              {t('prayer.extra.until', { time: clock(active.endTime) })}
            </AppText>
          </View>
        )}
        {today.map((moment, index) => (
          <View
            key={moment.name}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.md,
              borderBottomWidth: index === today.length - 1 ? 0 : 1,
              borderBottomColor: theme.colors.border,
            }}>
            <Icon
              name={ICONS[moment.name]}
              size={20}
              color={moment.forbidden ? theme.colors.danger : theme.colors.textMuted}
            />
            <View
              style={{
                flex: 1,
                flexDirection: isStacked ? 'column' : 'row',
                alignItems: isStacked ? 'flex-start' : 'center',
                gap: isStacked ? spacing.xxs : spacing.md,
              }}>
              <AppText weight="medium" style={{ flex: isStacked ? undefined : 1 }}>
                {momentLabel(moment.name)}
              </AppText>
              {moment.forbidden ? (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: spacing.xxs,
                  }}>
                  {rangeParts(moment.time, moment.endTime, clockStyle).map((part, position) => (
                    <AppText key={position} weight="medium" tabular>
                      {part}
                    </AppText>
                  ))}
                </View>
              ) : (
                <AppText weight="medium" tabular>
                  {clock(moment.time)}
                </AppText>
              )}
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}
