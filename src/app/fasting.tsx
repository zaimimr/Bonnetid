import { Fragment, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons';
import {
  AppText,
  Button,
  Card,
  Divider,
  ListRow,
  Screen,
  SectionHeader,
  Sheet,
} from '@/components/ui';
import { FastedTodayDone } from '@/components/season/FastedTodayDone';
import { RamadanFastGrid } from '@/components/season/RamadanFastGrid';
import { useNow } from '@/hooks/useNow';
import { useRamadanFasts } from '@/hooks/useRamadanFasts';
import {
  MAX_EARLIER_FASTS,
  earlierLeft,
  hasMadeUpOn,
  owedFasts,
  recentDays,
  shiftIsoDay,
} from '@/lib/fastKaza';
import { formatGregorianLong } from '@/lib/hijri';
import { t, tCount } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { hitSlop, opacity, radius, spacing } from '@/theme/tokens';

const ROW = { paddingHorizontal: spacing.md } as const;
const STEP_SIZE = 40;
const COUNT_WIDTH = 44;
const STEP_FONT_SCALE = 1.2;
const REMOVE_HIT_SIZE = 44;
const REMOVE_ICON_SIZE = 16;

function useLatched(value: boolean): boolean {
  const [latched, setLatched] = useState(value);
  if (value && !latched) setLatched(true);
  return latched || value;
}

function longDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return formatGregorianLong(new Date(year, month - 1, day, 12));
}

export default function FastingScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const fasts = useRamadanFasts(now);
  const kaza = useFastKaza((state) => state.kaza);
  const madeUp = useFastKaza((state) => state.madeUp);
  const removeMadeUp = useFastKaza((state) => state.removeMadeUp);
  const stepEarlier = useFastKaza((state) => state.stepEarlier);
  const [adding, setAdding] = useState(false);

  const owed = owedFasts(kaza);
  const earlier = earlierLeft(kaza);
  const yesterdayIso = shiftIsoDay(fasts.todayIso, -1);
  const dayLabel = (isoDate: string) =>
    isoDate === fasts.todayIso
      ? t('tracker.today')
      : isoDate === yesterdayIso
        ? t('tracker.yesterday')
        : longDate(isoDate);
  const ramadanDays = fasts.days.map((day) => day.isoDate);
  const madeUpToday = hasMadeUpOn(kaza, fasts.todayIso);
  const canMakeUpToday = owed > 0 && !madeUpToday && !ramadanDays.includes(fasts.todayIso);
  const showMadeUp = useLatched(kaza.madeUp.length > 0 || owed > 0);
  const showBar = useLatched(canMakeUpToday);
  const madeUpDates = [...kaza.madeUp].reverse();
  const addable = recentDays(kaza, fasts.todayIso).filter((day) => !ramadanDays.includes(day));

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
    <Screen scroll edges={[]}>
      <AppText size="xxl" weight="bold" heading style={{ marginTop: spacing.lg }}>
        {owed > 0 ? tCount('tracker.daysOwed', owed) : t('tracker.noDaysOwed')}
      </AppText>

      {fasts.days.length > 0 && (
        <>
          <SectionHeader title={t('tracker.ramadanYear', { year: fasts.hijriYear })} />
          <Card rounded="xl" padding="md" style={{ paddingHorizontal: spacing.xl }}>
            <RamadanFastGrid days={fasts.days} todayIso={fasts.todayIso} />
          </Card>
        </>
      )}

      <SectionHeader title={t('tracker.earlierYears')} />
      <Card padding="sm" rounded="xl">
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          }}>
          <AppText weight="medium" style={{ flex: 1 }}>
            {t('tracker.daysLabel')}
          </AppText>
          <StepButton
            glyph="−"
            accessibilityLabel={t('tracker.oneFewer')}
            disabled={earlier <= 0}
            onPress={() => stepEarlier(-1)}
          />
          <AppText
            size="lg"
            weight="semibold"
            tabular
            align="center"
            maxFontSizeMultiplier={STEP_FONT_SCALE}
            style={{ minWidth: COUNT_WIDTH }}>
            {earlier}
          </AppText>
          <StepButton
            glyph="+"
            accessibilityLabel={t('tracker.oneMore')}
            disabled={kaza.earlier >= MAX_EARLIER_FASTS}
            onPress={() => stepEarlier(1)}
          />
        </View>
      </Card>

      {showMadeUp && (
        <>
          <SectionHeader title={t('tracker.madeUp')} />
          <Card padding="sm" rounded="xl">
            {madeUpDates.map((isoDate, index) => (
              <Fragment key={isoDate}>
                {index > 0 && <Divider />}
                <ListRow
                  title={longDate(isoDate)}
                  leading={
                    <Icon name="check-circle" weight="fill" size={20} color={theme.colors.primary} />
                  }
                  trailing={
                    <Pressable
                      onPress={() => removeMadeUp(isoDate)}
                      accessibilityRole="button"
                      accessibilityLabel={t('tracker.removeDate', { date: longDate(isoDate) })}
                      style={({ pressed }) => [
                        {
                          width: REMOVE_HIT_SIZE,
                          height: REMOVE_HIT_SIZE,
                          marginVertical: -spacing.md,
                          marginEnd: -spacing.md,
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                        pressed && { opacity: opacity.pressed },
                      ]}>
                      <Icon name="x" size={REMOVE_ICON_SIZE} color={theme.colors.textMuted} />
                    </Pressable>
                  }
                  style={ROW}
                />
              </Fragment>
            ))}
            {owed > 0 && madeUpDates.length > 0 && <Divider />}
            {(owed > 0 || madeUpDates.length === 0) && (
              <View
                accessibilityState={{ disabled: owed <= 0 }}
                style={{ opacity: owed > 0 ? 1 : opacity.disabled }}>
                <ListRow
                  title={t('tracker.addDay')}
                  leading={<Icon name="plus-circle" size={20} color={theme.colors.primary} />}
                  onPress={owed > 0 ? () => setAdding(true) : undefined}
                  chevron
                  style={ROW}
                />
              </View>
            )}
          </Card>
        </>
      )}

      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('tracker.addDay')}>
        {addable.map((isoDate, index) => (
          <Fragment key={isoDate}>
            {index > 0 && <Divider inset={0} />}
            <ListRow
              title={dayLabel(isoDate)}
              onPress={() => {
                madeUp(isoDate);
                setAdding(false);
              }}
            />
          </Fragment>
        ))}
      </Sheet>
    </Screen>
      {showBar && (
        <View
          style={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.md,
            paddingBottom: insets.bottom + spacing.md,
            backgroundColor: theme.colors.surface,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}>
          {madeUpToday ? (
            <FastedTodayDone />
          ) : (
            <Button
              label={t('tracker.fastedToday')}
              fullWidth
              disabled={!canMakeUpToday}
              onPress={() => madeUp(fasts.todayIso)}
            />
          )}
        </View>
      )}
    </View>
  );
}

function StepButton({
  glyph,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  glyph: string;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          width: STEP_SIZE,
          height: STEP_SIZE,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.surfaceSunken,
          borderWidth: 1,
          borderColor: theme.colors.border,
          opacity: disabled ? opacity.disabled : 1,
        },
        pressed && !disabled && { opacity: opacity.pressed },
      ]}>
      <AppText size="xl" weight="medium" maxFontSizeMultiplier={STEP_FONT_SCALE}>
        {glyph}
      </AppText>
    </Pressable>
  );
}
