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
import { usePrayerLog } from '@/store/prayerLog';
import { useExemptMode, usePrayerTrackerEnabled } from '@/store/settings';
import { BELL_SIZE, PrayerBell } from './PrayerBell';
import { PrayerIcon } from './PrayerIcon';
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
  jummahMosqueName?: string;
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

const CHECK_SIZE = 24;
const CROWDED_COLUMN_SAVING = 10;

export function PrayerTimesCard({
  schedule,
  highlightedName,
  mosqueName,
  mosqueNote,
  jamatTimes = {},
  jummah = [],
  jummahMosqueName,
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
  const explained = lowSunPrayers(nightKind);
  const { scale, isStacked } = useFontScale();
  const { isWide } = useResponsive();
  const hasJamat = Object.values(jamatTimes).some(Boolean);
  const trackerEnabled = usePrayerTrackerEnabled();
  const exempt = useExemptMode();
  const showStatus = trackerEnabled && !exempt && statusDate != null && now != null;
  const hasMosque = Boolean(mosqueName);
  const showBells = onOpenNotificationSettings != null;
  const full = hasJamat && showBells && showStatus;
  const twelveHour = useClockStyle() === '12';
  const stacked = (isStacked || (full && twelveHour)) && !isWide;
  const crowded = full && !stacked;
  const baseColumnWidth = useTimeColumnWidth();
  const columnWidth = scaleWidth(
    crowded ? baseColumnWidth - CROWDED_COLUMN_SAVING : baseColumnWidth,
    scale,
  );
  const rowGap = stacked || crowded ? spacing.sm : spacing.md;
  const clock = useClock();

  return (
    <Card padding="sm" rounded="xl">
      {hasJamat && !stacked && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: spacing.md,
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
          {showStatus && <View style={{ width: CHECK_SIZE }} />}
          {showBells && <View style={{ width: BELL_SIZE }} />}
        </View>
      )}

      {schedule.map((entry, index) => {
        const isHighlighted = entry.name === highlightedName;
        const jamatTime = jamatTimes[entry.name];
        const showLabel = stacked || entry.name !== 'fajr_endtime';
        const status = statusDate ? statusOf(log, statusDate, entry.name) : null;
        const started =
          entry.isPrayer && (now ? entry.date.getTime() <= now.getTime() : false);
        const markable = showStatus && started && statusDate != null;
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
              disabled={!markable}
              onPress={() => {
                if (statusDate) markPrayer(statusDate, entry.name, status === 'prayed' ? null : 'prayed');
              }}
              accessibilityRole={markable ? 'checkbox' : undefined}
              accessibilityLabel={
                markable
                  ? status === 'prayed'
                    ? t('prayer.markedAsPrayed', { label: entry.label })
                    : t('prayer.notMarked', { label: entry.label })
                  : undefined
              }
              accessibilityState={markable ? { checked: status === 'prayed' } : undefined}
              style={({ pressed }) => [
                {
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: stacked ? 'flex-start' : 'center',
                  gap: rowGap,
                  paddingVertical: spacing.md,
                  paddingStart: spacing.md,
                  paddingEnd: showBells ? rowGap : spacing.md,
                },
                pressed && markable && { opacity: opacity.pressed },
              ]}>
              <PrayerIcon
                name={entry.name}
                size={20}
                color={isHighlighted ? theme.colors.primary : theme.colors.textMuted}
              />
              <View style={{ flex: 1, gap: stacked ? spacing.xs : 0 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: spacing.sm,
                    rowGap: spacing.xxs,
                  }}>
                  {showLabel && (
                    <AppText
                      weight={isHighlighted ? 'bold' : entry.isPrayer ? 'medium' : 'regular'}
                      tone={entry.isPrayer ? 'textPrimary' : 'textMuted'}
                      style={{ flexShrink: 1 }}>
                      {entry.label}
                    </AppText>
                  )}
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
              {!stacked && times}
              {showStatus &&
                (markable ? (
                  <Icon
                    name={status === 'prayed' ? 'check-circle' : 'circle'}
                    weight={status === 'prayed' ? 'fill' : 'regular'}
                    size={CHECK_SIZE}
                    color={status === 'prayed' ? theme.colors.primary : theme.colors.borderStrong}
                  />
                ) : (
                  <View style={{ width: CHECK_SIZE }} />
                ))}
            </Pressable>
            {showBells && (
              <View
                style={{
                  width: BELL_SIZE,
                  marginEnd: spacing.md,
                  marginTop: stacked ? spacing.md : 0,
                }}>
                {entry.isPrayer && entry.name !== 'fajr_endtime' && (
                  <PrayerBell
                    prayer={entry.name}
                    label={entry.label}
                    onOpenSettings={onOpenNotificationSettings}
                  />
                )}
              </View>
            )}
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
              <View style={{ flexShrink: 1 }}>
                <AppText weight="medium">
                  {jummah.length > 1 ? `${JUMUAH} ${index + 1}` : JUMUAH}
                </AppText>
                {jummahMosqueName && index === 0 ? (
                  <AppText size="xs" tone="textMuted" numberOfLines={1}>
                    {jummahMosqueName}
                  </AppText>
                ) : null}
              </View>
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
