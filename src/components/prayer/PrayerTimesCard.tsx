import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { isRTL, t } from '@/lib/i18n';
import { AppText, Badge, Card, Sheet, mirrored } from '@/components/ui';
import { useClock, useClockStyle } from '@/hooks/useClock';
import { useFontScale, scaleWidth } from '@/hooks/useFontScale';
import { useResponsive } from '@/hooks/useResponsive';
import { usePrayerMark } from '@/hooks/usePrayerMark';
import { useTheme } from '@/theme';
import { osloTimeToLocalClock } from '@/lib/time';
import { opacity, radius, spacing } from '@/theme/tokens';
import { statusOf } from '@/lib/prayerLog';
import { lowSunPrayers, type NightKind } from '@/lib/lowSun';
import type { JamatTimes, PrayerEntry, PrayerName } from '@/lib/prayerSchedule';
import type { MosqueJummah } from '@/api/types';
import { bellMode } from '@/lib/prayerBell';
import { usePrayerLog } from '@/store/prayerLog';
import { useExemptMode, usePrayerTrackerEnabled, useSettings } from '@/store/settings';
import { PrayerIcon } from './PrayerIcon';
import { PrayerRowSheet } from './PrayerRowSheet';
import { TimeCell, TimeCellRow, useTimeColumnWidth } from './TimeCell';

export type { JamatTimes };

const ADHAN = t('prayer.adhan');
const JAMAAT = t('prayer.jamaat');
const JUMUAH = t('prayer.jumuah');

export type PrayerTimesCardProps = {
  schedule: PrayerEntry[];
  highlightedName?: PrayerName;
  mosqueName?: string;
  mosqueNote?: string;
  jamatTimes?: JamatTimes;
  jummah?: MosqueJummah[];
  jamatStale?: boolean;
  jummahStale?: boolean;
  statusDate?: string;
  now?: Date;
  nightKind?: NightKind;
  onPressMosque?: () => void;
  onSelectMosque?: () => void;
  onFindJumuah?: () => void;
  onOpenNotificationSettings?: () => void;
};

const LEADING_SIZE = 20;
const STATUS_SIZE = 18;
const NAME_MIN_FONT_SCALE = 0.8;
const TWELVE_HOUR_COLUMN_SAVING = 10;

export function PrayerTimesCard({
  schedule,
  highlightedName,
  mosqueName,
  mosqueNote,
  jamatTimes = {},
  jummah = [],
  jamatStale = false,
  jummahStale = false,
  statusDate,
  now,
  nightKind = 'normal',
  onPressMosque,
  onSelectMosque,
  onFindJumuah,
  onOpenNotificationSettings,
}: PrayerTimesCardProps) {
  const theme = useTheme();
  const log = usePrayerLog((state) => state.log);
  const markPrayer = usePrayerMark();
  const [whyOpen, setWhyOpen] = useState(false);
  const [openName, setOpenName] = useState<PrayerName | null>(null);
  const notificationsEnabled = useSettings((state) => state.notificationsEnabled);
  const notificationPrayers = useSettings((state) => state.notificationPrayers);
  const notificationSound = useSettings((state) => state.notificationSound);
  const notificationPrayerSounds = useSettings((state) => state.notificationPrayerSounds);
  const explained = lowSunPrayers(nightKind);
  const { scale, isStacked } = useFontScale();
  const { isWide } = useResponsive();
  const hasJamat = Object.values(jamatTimes).some(Boolean);
  const trackerEnabled = usePrayerTrackerEnabled();
  const exempt = useExemptMode();
  const showStatus = trackerEnabled && !exempt && statusDate != null && now != null;
  const hasMosque = Boolean(mosqueName);
  const stacked = isStacked && !isWide;
  const twelveHour = useClockStyle() === '12';
  const tight = hasJamat && twelveHour && !stacked;
  const baseColumnWidth = useTimeColumnWidth();
  const columnWidth = scaleWidth(
    tight ? baseColumnWidth - TWELVE_HOUR_COLUMN_SAVING : baseColumnWidth,
    scale,
  );
  const rowGap = stacked || tight ? spacing.sm : spacing.md;
  const rowPadding = tight ? spacing.sm : spacing.md;
  const clock = useClock();
  const rows = schedule.map((entry) => {
    const status = statusDate ? statusOf(log, statusDate, entry.name) : null;
    const started = entry.isPrayer && (now ? entry.date.getTime() <= now.getTime() : false);
    const markable = showStatus && started && statusDate != null;
    const bell =
      onOpenNotificationSettings != null && entry.isPrayer && entry.name !== 'fajr_endtime'
        ? {
            prayer: entry.name,
            mode: bellMode(
              notificationsEnabled,
              notificationPrayers[entry.name],
              notificationSound,
              notificationPrayerSounds[entry.name],
            ),
            onOpenSettings: onOpenNotificationSettings,
          }
        : undefined;
    return { entry, prayed: showStatus && status === 'prayed', markable, bell };
  });
  const open = rows.find((row) => row.entry.name === openName);
  const hasStatusColumn = rows.some((row) => row.bell != null);

  return (
    <Card padding="sm" rounded="xl">
      {hasJamat && !stacked && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: rowPadding,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xs,
            gap: rowGap,
          }}>
          <View style={{ flex: 1 }} />
          <AppText
            size="xs"
            weight="medium"
            tone="textMuted"
            align={isRTL() ? 'left' : 'right'}
            style={{ width: columnWidth }}>
            {ADHAN}
          </AppText>
          <AppText
            size="xs"
            weight="medium"
            tone="textMuted"
            align={isRTL() ? 'left' : 'right'}
            style={{ width: columnWidth }}>
            {JAMAAT}
          </AppText>
        </View>
      )}

      {rows.map(({ entry, prayed, markable, bell }, index) => {
        const isHighlighted = entry.name === highlightedName;
        const jamatTime = jamatTimes[entry.name];
        const tappable = markable || bell != null;
        const bellOn = bell != null && bell.mode !== 'silent';
        const nameMuted = prayed || !entry.isPrayer;
        const spoken = [
          markable && prayed ? t('prayer.markedAsPrayed', { label: entry.label }) : entry.label,
          clock(entry.time),
          hasJamat && jamatTime ? `${JAMAAT} ${clock(jamatTime)}` : null,
          bell &&
            t(
              bell.mode === 'adhan'
                ? 'prayer.bellAdhan'
                : bell.mode === 'sound'
                  ? 'prayer.bellSound'
                  : 'prayer.bellSilent',
              { label: entry.label },
            ),
        ]
          .filter(Boolean)
          .join(', ');
        const times = (
          <>
            <TimeCell
              value={entry.time}
              label={hasJamat ? ADHAN : ''}
              stacked={stacked}
              width={hasJamat ? columnWidth : undefined}
              weight={isHighlighted ? 'bold' : 'medium'}
              tone={entry.isPrayer ? 'textPrimary' : 'textMuted'}
            />
            {hasJamat && (
              <TimeCell
                value={jamatTime ?? '–'}
                label={JAMAAT}
                stacked={stacked}
                width={columnWidth}
                weight={isHighlighted ? 'semibold' : 'regular'}
                tone={jamatTime ? 'primary' : 'textMuted'}
              />
            )}
          </>
        );

        return (
          <View
            key={entry.name}
            style={{
              flexDirection: 'row',
              alignItems: stacked ? 'flex-start' : 'center',
              borderRadius: radius.lg,
              backgroundColor: isHighlighted ? theme.colors.primarySoft : 'transparent',
              borderBottomWidth: index === schedule.length - 1 || isHighlighted ? 0 : 1,
              borderBottomColor: theme.colors.border,
            }}>
            <Pressable
              disabled={!tappable}
              onPress={() => setOpenName(entry.name)}
              accessibilityRole={tappable ? 'button' : undefined}
              accessibilityLabel={tappable ? spoken : undefined}
              style={({ pressed }) => [
                {
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: stacked ? 'flex-start' : 'center',
                  gap: rowGap,
                  paddingVertical: spacing.md,
                  paddingHorizontal: rowPadding,
                },
                pressed && tappable && { opacity: opacity.pressed },
              ]}>
              {prayed ? (
                <Icon
                  name="check-circle"
                  weight="fill"
                  size={LEADING_SIZE}
                  color={theme.colors.primary}
                />
              ) : (
                <PrayerIcon
                  name={entry.name}
                  size={LEADING_SIZE}
                  color={isHighlighted ? theme.colors.primary : theme.colors.textMuted}
                />
              )}
              <View style={{ flex: 1, gap: stacked ? spacing.xs : 0 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: spacing.sm,
                    rowGap: spacing.xxs,
                  }}>
                  <AppText
                    weight={isHighlighted ? 'bold' : entry.isPrayer ? 'medium' : 'regular'}
                    tone={nameMuted ? 'textMuted' : 'textPrimary'}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={NAME_MIN_FONT_SCALE}
                    style={{ flexShrink: 1 }}>
                    {entry.label}
                  </AppText>
                  {explained.includes(entry.name) && (
                    <Pressable
                      onPress={() => setWhyOpen(true)}
                      accessibilityRole="button"
                      hitSlop={spacing.sm}
                      style={({ pressed }) => pressed && { opacity: opacity.pressed }}>
                      <AppText size="xs" weight="medium" tone="primary">
                        {t('prayer.lowSun.why')}
                      </AppText>
                    </Pressable>
                  )}
                  {isHighlighted && <Badge label={t('prayer.now')} variant="primary" />}
                </View>
                {stacked && <TimeCellRow>{times}</TimeCellRow>}
              </View>
              {hasStatusColumn && (
                <View
                  style={{
                    width: STATUS_SIZE,
                    height: LEADING_SIZE,
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                  }}>
                  {bellOn && (
                    <Icon
                      name={bell?.mode === 'adhan' ? 'bell-simple-ringing' : 'bell-simple'}
                      size={STATUS_SIZE}
                      color={theme.colors.textMuted}
                    />
                  )}
                </View>
              )}
              {!stacked && times}
            </Pressable>
          </View>
        );
      })}

      {hasMosque && jummah.length > 0 && (
        <View
          style={{
            marginTop: spacing.xs,
            marginHorizontal: spacing.xs,
            marginBottom: spacing.xs,
            backgroundColor: theme.colors.surfaceSunken,
            borderRadius: radius.lg,
            paddingVertical: spacing.xs,
          }}>
          {jummah.map((entry, index) => (
            <View
              key={entry.id}
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                columnGap: spacing.md,
                rowGap: spacing.xxs,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.md,
                borderBottomWidth: index === jummah.length - 1 ? 0 : 1,
                borderBottomColor: theme.colors.border,
              }}>
              <Icon name="users-three" size={18} color={theme.colors.primary} />
              <AppText weight="medium" style={{ flexShrink: 1 }}>
                {jummah.length > 1 ? `${JUMUAH} ${index + 1}` : JUMUAH}
              </AppText>
              {jummahStale && <Badge label={t('mosque.maybeOutdated')} variant="neutral" />}
              <AppText
                weight="semibold"
                tone={jummahStale ? 'textSecondary' : 'primary'}
                tabular
                style={{ marginStart: 'auto' }}>
                {clock((statusDate && osloTimeToLocalClock(statusDate, entry.jummah)) ?? entry.jummah)}
              </AppText>
            </View>
          ))}
        </View>
      )}

      {onFindJumuah && (
        <Pressable
          onPress={onFindJumuah}
          accessibilityRole="button"
          style={({ pressed }) => [
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.md,
              borderTopWidth: 1,
              borderTopColor: theme.colors.border,
            },
            pressed && { opacity: opacity.pressed },
          ]}>
          <Icon name="minbar" size={18} color={theme.colors.primary} />
          <AppText size="sm" weight="medium" tone="primary" style={{ flex: 1 }}>
            {t('prayer.jumuahNearby')}
          </AppText>
          <Icon name="caret-right" size={16} color={theme.colors.primary} style={mirrored} />
        </Pressable>
      )}

      {hasMosque && (
        <Pressable
          onPress={onPressMosque}
          style={({ pressed }) => [
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
              borderTopWidth: 1,
              borderTopColor: theme.colors.border,
            },
            pressed && { opacity: opacity.pressed },
          ]}>
          <Icon name="mosque" size={15} color={theme.colors.textMuted} />
          <AppText size="xs" tone="textMuted" style={{ flex: 1 }} numberOfLines={2}>
            {mosqueNote ??
              t('prayer.jamaatTimesFrom', { mosqueName })}
          </AppText>
          {jamatStale && <Badge label={t('mosque.maybeOutdated')} variant="neutral" />}
          <Icon name="caret-right" size={14} color={theme.colors.textMuted} style={mirrored} />
        </Pressable>
      )}

      {!hasMosque && onSelectMosque && (
        <Pressable
          onPress={onSelectMosque}
          style={({ pressed }) => [
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.md,
              borderTopWidth: 1,
              borderTopColor: theme.colors.border,
            },
            pressed && { opacity: opacity.pressed },
          ]}>
          <Icon name="mosque" size={18} color={theme.colors.primary} />
          <AppText size="sm" weight="medium" tone="primary" style={{ flex: 1 }}>
            {t('prayer.chooseYourMosqueTo')}
          </AppText>
          <Icon name="caret-right" size={16} color={theme.colors.primary} style={mirrored} />
        </Pressable>
      )}
      {open && (
        <PrayerRowSheet
          label={open.entry.label}
          onClose={() => setOpenName(null)}
          prayed={
            open.markable && statusDate
              ? {
                  value: open.prayed,
                  onChange: (value) => markPrayer(statusDate, open.entry.name, value ? 'prayed' : null),
                }
              : undefined
          }
          bell={open.bell}
        />
      )}
      <Sheet
        visible={whyOpen}
        onClose={() => setWhyOpen(false)}
        title={
          nightKind === 'midnightSun'
            ? t('prayer.lowSun.midnightSunTitle')
            : t('prayer.lowSun.twilightTitle')
        }>
        <View style={{ gap: spacing.md }}>
          <AppText>
            {nightKind === 'midnightSun'
              ? t('prayer.lowSun.midnightSunBody')
              : t('prayer.lowSun.twilightBody')}
          </AppText>
          <AppText tone="textMuted">{t('prayer.lowSun.rule')}</AppText>
        </View>
      </Sheet>
    </Card>
  );
}
