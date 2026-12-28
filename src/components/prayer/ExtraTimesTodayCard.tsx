import { useMemo } from 'react';
import { View } from 'react-native';
import type { PrayerDay } from '@/api/types';
import { Icon, type IconName } from '@/components/icons';
import { AppText, Card, SectionHeader } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { useOptInFeature } from '@/hooks/useFeature';
import {
  buildDayMoments,
  dayMomentStatus,
  type DayMoment,
  type DayMomentName,
} from '@/lib/extraTimes';
import { t } from '@/lib/i18n';
import { formatDurationShort, type PrayerTimeZone } from '@/lib/time';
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

function stateLabel(moment: DayMoment): string {
  return moment.forbidden ? t('prayer.extra.forbidden') : momentLabel(moment.name);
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

  const { active, next } = dayMomentStatus([...yesterday, ...today], now);
  const state = active ?? next;

  return (
    <View>
      <SectionHeader title={t('prayer.extra.title')} />
      <Card padding="sm" rounded="xl" onPress={onPress}>
        {state && (
          <View
            style={{
              gap: spacing.xxs,
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.md,
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.border,
            }}>
            <AppText size="xl" weight="bold" heading>
              {stateLabel(state)}
            </AppText>
            <AppText size="sm" tone="textSecondary" tabular>
              {active
                ? t('prayer.extra.until', { time: clock(active.endTime) })
                : t('prayer.in', {
                    countdown: formatDurationShort(state.start.getTime() - now.getTime()),
                  })}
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
            <AppText weight="medium" style={{ flex: 1 }}>
              {momentLabel(moment.name)}
            </AppText>
            <AppText weight="medium" tabular>
              {moment.forbidden
                ? `${clock(moment.time, false)}–${clock(moment.endTime)}`
                : clock(moment.time)}
            </AppText>
          </View>
        ))}
      </Card>
    </View>
  );
}
