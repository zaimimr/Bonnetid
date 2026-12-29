import { Fragment, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import {
  AppText,
  Button,
  Card,
  Divider,
  IconButton,
  ListRow,
  Screen,
  SectionHeader,
  Sheet,
} from '@/components/ui';
import { RamadanFastGrid } from '@/components/season/RamadanFastGrid';
import { useNow } from '@/hooks/useNow';
import { useRamadanFasts } from '@/hooks/useRamadanFasts';
import { MAX_EARLIER_FASTS, hasMadeUpOn, owedFasts, recentDays } from '@/lib/fastKaza';
import { formatGregorianLong } from '@/lib/hijri';
import { t, tCount } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { hitSlop, opacity, radius, spacing } from '@/theme/tokens';

const ROW = { paddingHorizontal: spacing.md } as const;
const STEP_SIZE = 40;
const COUNT_WIDTH = 44;
const STEP_FONT_SCALE = 1.2;

function longDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return formatGregorianLong(new Date(year, month - 1, day, 12));
}

export default function FastingScreen() {
  const theme = useTheme();
  const now = useNow();
  const fasts = useRamadanFasts(now);
  const kaza = useFastKaza((state) => state.kaza);
  const madeUp = useFastKaza((state) => state.madeUp);
  const removeMadeUp = useFastKaza((state) => state.removeMadeUp);
  const setEarlier = useFastKaza((state) => state.setEarlier);
  const [adding, setAdding] = useState(false);

  const owed = owedFasts(kaza);
  const ramadanDays = fasts.days.map((day) => day.isoDate);
  const canMakeUpToday =
    owed > 0 && !hasMadeUpOn(kaza, fasts.todayIso) && !ramadanDays.includes(fasts.todayIso);
  const madeUpDates = [...kaza.madeUp].reverse();
  const addable = recentDays(kaza, fasts.todayIso).filter((day) => !ramadanDays.includes(day));

  return (
    <Screen scroll edges={[]}>
      <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
        <AppText size="xxl" weight="bold" heading>
          {owed > 0 ? tCount('tracker.daysOwed', owed) : t('tracker.noDaysOwed')}
        </AppText>
        {canMakeUpToday && (
          <Button
            label={t('tracker.fastedToday')}
            fullWidth
            onPress={() => madeUp(fasts.todayIso)}
          />
        )}
      </View>

      {fasts.days.length > 0 && (
        <>
          <SectionHeader title={t('tracker.ramadanYear', { year: fasts.hijriYear })} />
          <Card rounded="xl" padding="lg">
            <RamadanFastGrid days={fasts.days} todayIso={fasts.todayIso} />
          </Card>
        </>
      )}

      {(madeUpDates.length > 0 || owed > 0) && (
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
                    <IconButton
                      name="x"
                      accessibilityLabel={t('tracker.removeDate', { date: longDate(isoDate) })}
                      onPress={() => removeMadeUp(isoDate)}
                    />
                  }
                  style={ROW}
                />
              </Fragment>
            ))}
            {owed > 0 && madeUpDates.length > 0 && <Divider />}
            {owed > 0 && (
              <ListRow
                title={t('tracker.addDay')}
                leading={<Icon name="plus-circle" size={20} color={theme.colors.primary} />}
                onPress={() => setAdding(true)}
                chevron
                style={ROW}
              />
            )}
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
            disabled={kaza.earlier <= 0}
            onPress={() => setEarlier(kaza.earlier - 1)}
          />
          <AppText
            size="lg"
            weight="semibold"
            tabular
            align="center"
            maxFontSizeMultiplier={STEP_FONT_SCALE}
            style={{ minWidth: COUNT_WIDTH }}>
            {kaza.earlier}
          </AppText>
          <StepButton
            glyph="+"
            accessibilityLabel={t('tracker.oneMore')}
            disabled={kaza.earlier >= MAX_EARLIER_FASTS}
            onPress={() => setEarlier(kaza.earlier + 1)}
          />
        </View>
      </Card>

      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('tracker.addDay')}>
        {addable.map((isoDate, index) => (
          <Fragment key={isoDate}>
            {index > 0 && <Divider />}
            <ListRow
              title={longDate(isoDate)}
              onPress={() => {
                madeUp(isoDate);
                setAdding(false);
              }}
            />
          </Fragment>
        ))}
      </Sheet>
    </Screen>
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
