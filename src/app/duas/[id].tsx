import { View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { DuaCard } from '@/components/duas/DuaCard';
import { EmptyState, Screen } from '@/components/ui';
import { categoryById, duaById, isDaytimeCategory } from '@/lib/duas';
import { useOptInFeature } from '@/hooks/useFeature';
import { spacing } from '@/theme/tokens';
import { FeatureGate } from '@/components/FeatureGate';
import { t } from '@/lib/i18n';

function DuaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const daytimeEnabled = useOptInFeature('dua-morning-evening');
  const dua = id ? duaById(id) : null;

  if (!dua || (isDaytimeCategory(dua.category) && !daytimeEnabled)) {
    return (
      <Screen edges={[]}>
        <EmptyState message={t('duas.couldNotFindThis')} icon="book-open" />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={[]}>
      <Stack.Screen
        options={{ title: categoryById(dua.category)?.title ?? t('duas.dua') }}
      />
      <View style={{ gap: spacing.lg, marginTop: spacing.md }}>
        <DuaCard dua={dua} />
      </View>
    </Screen>
  );
}

export default function DuaScreenRoute() {
  return (
    <FeatureGate flag="duas">
      <DuaScreen />
    </FeatureGate>
  );
}
