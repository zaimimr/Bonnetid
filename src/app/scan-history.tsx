import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { FeatureGate } from '@/components/FeatureGate';
import { VerdictBadge } from '@/components/halal/VerdictBadge';
import { AppText, Button, Card, Divider, EmptyState, ListRow, Screen } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useScanHistory, type ScanEntry } from '@/store/halalScans';
import { spacing } from '@/theme/tokens';

export default function ScanHistoryRoute() {
  return (
    <FeatureGate flag="halal-scanner">
      <ScanHistoryScreen />
    </FeatureGate>
  );
}

function ScanHistoryScreen() {
  const router = useRouter();
  const entries = useScanHistory((state) => state.entries);
  const clearHistory = useScanHistory((state) => state.clearHistory);

  if (entries.length === 0) {
    return (
      <Screen scroll edges={[]}>
        <EmptyState message={t('halal.noScans')} icon="barcode" />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={[]}>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg }}>
        <Card rounded="lg" padding="md">
          {entries.map((entry, index) => (
            <View key={entry.barcode}>
              {index > 0 && <Divider />}
              <HistoryRow
                entry={entry}
                onPress={() =>
                  router.push({ pathname: '/scan/[barcode]', params: { barcode: entry.barcode, source: 'history' } })
                }
              />
            </View>
          ))}
        </Card>
        <Button label={t('halal.clearHistory')} variant="ghost" fullWidth onPress={clearHistory} />
      </View>
    </Screen>
  );
}

function HistoryRow({ entry, onPress }: { entry: ScanEntry; onPress: () => void }) {
  return (
    <ListRow
      title={entry.name ?? t('halal.barcode', { barcode: entry.barcode })}
      subtitle={entry.brand ?? undefined}
      trailing={
        entry.verdict ? (
          <VerdictBadge verdict={entry.verdict} />
        ) : (
          <AppText size="xs" tone="textMuted">
            {t('halal.notFound')}
          </AppText>
        )
      }
      chevron
      onPress={onPress}
    />
  );
}
