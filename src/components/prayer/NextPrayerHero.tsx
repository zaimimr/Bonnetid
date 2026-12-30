import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { useClock } from '@/hooks/useClock';
import { t } from '@/lib/i18n';
import { AppText, Card, mirrored } from '@/components/ui';
import { useTheme } from '@/theme';
import { hitSlop, opacity, spacing } from '@/theme/tokens';
import type { NextPrayerResult } from '@/lib/prayerSchedule';
import { formatCountdown } from '@/lib/time';

function inCountdown(countdown: string): string {
  return t('prayer.in', { countdown });
}

export type EidHeroPrayer = {
  title: string;
  mosqueName: string;
  times: string[];
  next: Date | null;
};

export type NextPrayerHeroProps = {
  nextPrayer: NextPrayerResult | null;
  eidPrayer?: EidHeroPrayer | null;
  now: Date;
  hijriText: string;
  gregorianText: string;
  onPressDate?: () => void;
  onShare?: () => void;
  mark?: HeroMark | null;
};

export type HeroMark = { prayed: boolean; label: string; onPress: () => void };

const TOUCH_TARGET = 44;
const SHARE_ICON_SIZE = 18;
const MARK_ICON_SIZE = 20;

export function NextPrayerHero({
  nextPrayer,
  eidPrayer,
  now,
  hijriText,
  gregorianText,
  onPressDate,
  onShare,
  mark,
}: NextPrayerHeroProps) {
  const theme = useTheme();

  return (
    <Card rounded="xl" padding="xl">
      {eidPrayer ? (
        <EidPrayerBlock prayer={eidPrayer} now={now} />
      ) : (
        nextPrayer && (
          <NextPrayerBlock nextPrayer={nextPrayer} now={now} onShare={onShare} mark={mark} />
        )
      )}
      <Pressable
        onPress={onPressDate}
        disabled={!onPressDate}
        hitSlop={hitSlop}
        style={({ pressed }) => [
          {
            marginTop: spacing.xl,
            paddingTop: spacing.md,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.md,
          },
          pressed && { opacity: opacity.pressed },
        ]}>
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <AppText size="sm" tone="textMuted">
            {gregorianText}
          </AppText>
          <AppText size="sm" weight="medium" tone="textSecondary">
            {hijriText}
          </AppText>
        </View>
        {onPressDate && <Icon name="caret-right" size={14} color={theme.colors.textMuted} style={mirrored} />}
      </Pressable>
    </Card>
  );
}

function NextPrayerBlock({
  nextPrayer,
  now,
  onShare,
  mark,
}: {
  nextPrayer: NextPrayerResult;
  now: Date;
  onShare?: () => void;
  mark?: HeroMark | null;
}) {
  const theme = useTheme();
  const clock = useClock();
  const current = nextPrayer.current;
  const countdownTarget = current?.end?.date ?? nextPrayer.next.date;
  const countdownLabel = current ? (current.end?.label ?? nextPrayer.next.label) : null;
  const remaining = countdownTarget.getTime() - now.getTime();

  return (
    <View style={{ gap: spacing.xxs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <AppText size="sm" weight="medium" tone="textMuted" style={{ flex: 1 }}>
          {current
            ? t('prayer.currentPrayer')
            : nextPrayer.isTomorrow
              ? t('prayer.nextPrayerTomorrow')
              : t('prayer.nextPrayer')}
        </AppText>
        {onShare && (
          <Pressable
            onPress={onShare}
            hitSlop={(TOUCH_TARGET - SHARE_ICON_SIZE) / 2}
            accessibilityRole="button"
            accessibilityLabel={t('prayer.share.action')}
            style={({ pressed }) => pressed && { opacity: opacity.pressed }}>
            <Icon name="paper-plane-tilt" size={SHARE_ICON_SIZE} color={theme.colors.textMuted} style={mirrored} />
          </Pressable>
        )}
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          columnGap: spacing.md,
          rowGap: spacing.xxs,
        }}>
        <AppText
          size="display"
          weight="bold"
          tone="primary"
          heading
          style={{ flexShrink: 0 }}>
          {current ? current.label : nextPrayer.next.label}
        </AppText>
        <AppText size="xxl" weight="semibold" tabular style={{ flexShrink: 0 }}>
          {clock(current ? current.time : nextPrayer.next.time)}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <AppText size="sm" weight="medium" tone="textSecondary" tabular style={{ flex: 1 }}>
          {countdownLabel
            ? t('prayer.in2', { countdownLabel, value: formatCountdown(remaining) })
            : inCountdown(formatCountdown(remaining))}
        </AppText>
        {mark && (
          <Pressable
            onPress={mark.onPress}
            hitSlop={(TOUCH_TARGET - MARK_ICON_SIZE) / 2}
            accessibilityRole="button"
            accessibilityLabel={`${mark.label}, ${mark.prayed ? t('prayer.prayed') : t('prayer.notPrayed')}`}
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
              pressed && { opacity: opacity.pressed },
            ]}>
            <Icon
              name={mark.prayed ? 'check-circle' : 'circle'}
              weight={mark.prayed ? 'fill' : 'regular'}
              size={MARK_ICON_SIZE}
              color={mark.prayed ? theme.colors.primary : theme.colors.textMuted}
            />
            <AppText size="sm" weight="medium" tone={mark.prayed ? 'primary' : 'textSecondary'}>
              {t('prayer.prayed')}
            </AppText>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function EidPrayerBlock({ prayer, now }: { prayer: EidHeroPrayer; now: Date }) {
  const clock = useClock();
  return (
    <View style={{ gap: spacing.xxs }}>
      <AppText size="sm" weight="medium" tone="textMuted">
        {prayer.title}
      </AppText>
      <AppText size="xxl" weight="bold" tone="primary" heading>
        {prayer.mosqueName}
      </AppText>
      <AppText size="xl" weight="semibold" tabular>
        {prayer.times.map((time) => clock(time)).join(' · ')}
      </AppText>
      <AppText size="sm" weight="medium" tone="textSecondary" tabular>
        {prayer.next
          ? inCountdown(formatCountdown(prayer.next.getTime() - now.getTime()))
          : t('prayer.inProgress')}
      </AppText>
    </View>
  );
}
