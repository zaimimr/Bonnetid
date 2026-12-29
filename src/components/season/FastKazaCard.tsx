import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Button, Card, Divider } from '@/components/ui';
import { OwedFastsSheet } from '@/components/season/OwedFastsSheet';
import { RamadanFastGrid } from '@/components/season/RamadanFastGrid';
import { useRamadanFasts } from '@/hooks/useRamadanFasts';
import { hasMadeUpOn, owedBreakdown } from '@/lib/fastKaza';
import { formatGregorianShort } from '@/lib/hijri';
import { t, tCount } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { spacing } from '@/theme/tokens';

const MADE_UP_SHOWN = 5;

function shortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return formatGregorianShort(new Date(year, month - 1, day, 12));
}

export function FastKazaCard({ now }: { now: Date }) {
  const fasts = useRamadanFasts(now);
  const kaza = useFastKaza((state) => state.kaza);
  const madeUp = useFastKaza((state) => state.madeUp);
  const undoMadeUp = useFastKaza((state) => state.undoMadeUp);
  const [editing, setEditing] = useState(false);

  if (fasts.isRamadan) {
    if (fasts.days.length === 0) return null;
    return (
      <Card rounded="xl" padding="lg">
        <AppText weight="semibold" style={{ marginBottom: spacing.md }}>
          {fasts.hijriYear != null
            ? t('tracker.ramadanYear', { year: fasts.hijriYear })
            : t('season.ramadan')}
        </AppText>
        <RamadanFastGrid fasts={fasts} />
      </Card>
    );
  }

  if (kaza.owed <= 0) return null;

  const { years, earlier } = owedBreakdown(kaza);
  const madeUpToday = hasMadeUpOn(kaza, fasts.todayIso);
  const madeUpDates = kaza.madeUp.slice(-MADE_UP_SHOWN).reverse();

  return (
    <Card rounded="xl" padding="lg">
      <AppText size="xl" weight="bold" heading>
        {tCount('tracker.fastsOwed', kaza.owed)}
      </AppText>
      <Button
        label={madeUpToday ? t('prayer.undo') : t('tracker.fastedToday')}
        variant={madeUpToday ? 'secondary' : 'primary'}
        fullWidth
        onPress={() => (madeUpToday ? undoMadeUp(fasts.todayIso) : madeUp(fasts.todayIso))}
        style={{ marginTop: spacing.md }}
      />
      <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
        {years.map(({ year, count }) => (
          <Line key={year} label={t('tracker.ramadanYear', { year })} value={String(count)} />
        ))}
        {earlier > 0 && <Line label={t('tracker.earlierYears')} value={String(earlier)} />}
        {madeUpDates.length > 0 && (
          <>
            <Divider />
            <Line label={t('tracker.madeUp')} value={madeUpDates.map(shortDate).join(', ')} />
          </>
        )}
      </View>
      <Button
        label={t('tracker.changeCount')}
        variant="ghost"
        size="sm"
        onPress={() => setEditing(true)}
        style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
      />
      <OwedFastsSheet visible={editing} onClose={() => setEditing(false)} />
    </Card>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
      <AppText size="sm" tone="textMuted">
        {label}
      </AppText>
      <AppText size="sm" weight="semibold" tabular align="right" style={{ flexShrink: 1 }}>
        {value}
      </AppText>
    </View>
  );
}
