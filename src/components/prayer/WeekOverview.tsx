import { Pressable, View } from 'react-native';
import { t } from '@/lib/i18n';
import { AppText, Card } from '@/components/ui';
import { isDue, type WeekCell, type WeekColumn } from '@/lib/prayerLog';
import { weekdayName } from '@/lib/hijri';
import { useTheme } from '@/theme';
import { opacity, radius, spacing } from '@/theme/tokens';

const WEEKDAY_LABELS = t('prayer.weekdayLabels', { returnObjects: true });
const DOT_SIZE = 9;
const EXEMPT_DASH_HEIGHT = 3;

export type WeekOverviewProps = {
  columns: WeekColumn[];
  selectedIso: string;
  onSelect: (isoDate: string) => void;
};

export function WeekOverview({ columns, selectedIso, onSelect }: WeekOverviewProps) {
  const theme = useTheme();

  return (
    <Card padding="sm" rounded="xl">
      <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <AppText size="sm" tone="textMuted">
          {t('prayer.thisWeek')}
        </AppText>
      </View>
      <View
        style={{
          flexDirection: 'row',
          paddingHorizontal: spacing.xs,
          paddingTop: spacing.md,
          paddingBottom: spacing.sm,
        }}>
        {columns.map((column, index) => {
          const selected = column.isoDate === selectedIso;
          return (
            <Pressable
              key={column.isoDate}
              onPress={() => onSelect(column.isoDate)}
              disabled={column.isFuture}
              accessibilityRole="button"
              accessibilityLabel={`${weekdayName((index + 1) % 7)}${t('prayer.separator')}${describe(column)}`}
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                {
                  flex: 1,
                  alignItems: 'center',
                  gap: spacing.md,
                  paddingVertical: spacing.md,
                  borderRadius: radius.lg,
                  backgroundColor: selected ? theme.colors.primarySoft : 'transparent',
                },
                pressed && { opacity: opacity.pressed },
              ]}>
              <AppText
                size="sm"
                weight={column.isToday ? 'bold' : 'regular'}
                tone={selected ? 'onPrimarySoft' : 'textMuted'}
                maxFontSizeMultiplier={1.3}
                numberOfLines={1}
                adjustsFontSizeToFit>
                {WEEKDAY_LABELS[index]}
              </AppText>
              <View style={{ gap: spacing.xs }}>
                {column.cells.map((cell) => (
                  <Dot key={cell.prayer} cell={cell} isToday={column.isToday} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function describe(column: WeekColumn): string {
  if (column.isFuture)
    return t('prayer.notStarted');
  const prayed = column.cells.filter((cell) => cell.status === 'prayed').length;
  const started = column.cells.filter((cell) => cell.started);
  if (column.cells.every((cell) => cell.status === 'exempt'))
    return t('prayer.exempt');
  if (started.length === 0)
    return t('prayer.noPrayersYet');
  const counted = started.filter((cell) => cell.status !== 'exempt').length;
  if (counted === 0)
    return t('prayer.exempt');
  return t('prayer.ofPrayed', { prayed, started: counted });
}

function Dot({ cell, isToday }: { cell: WeekCell; isToday: boolean }) {
  const theme = useTheme();
  const prayed = cell.status === 'prayed';
  const due = isDue(cell);
  const ring = !prayed && (due || isToday);

  if (cell.status === 'exempt') {
    return (
      <View style={{ width: DOT_SIZE, height: DOT_SIZE, justifyContent: 'center' }}>
        <View
          style={{
            height: EXEMPT_DASH_HEIGHT,
            borderRadius: radius.full,
            backgroundColor: theme.colors.borderStrong,
          }}
        />
      </View>
    );
  }

  return (
    <View
      style={{
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: radius.full,
        backgroundColor: prayed
          ? theme.colors.primary
          : ring
            ? 'transparent'
            : theme.colors.surfaceSunken,
        borderWidth: ring ? 1 : 0,
        borderColor: theme.colors.borderStrong,
      }}
    />
  );
}
