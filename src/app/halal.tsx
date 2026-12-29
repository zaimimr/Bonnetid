import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FeatureGate } from '@/components/FeatureGate';
import { HalalList } from '@/components/halal/HalalList';
import { HalalScanner } from '@/components/halal/HalalScanner';
import { Screen, SegmentedControl } from '@/components/ui';
import { useFeature } from '@/hooks/useFeature';
import { halalSegments, type HalalSegment } from '@/lib/halal';
import { t } from '@/lib/i18n';
import { spacing } from '@/theme/tokens';

export default function HalalRoute() {
  const places = useFeature('halal-places');

  return (
    <FeatureGate flag={places ? 'halal-places' : 'halal-scanner'}>
      <HalalScreen />
    </FeatureGate>
  );
}

function HalalScreen() {
  const params = useLocalSearchParams<{ segment?: string }>();
  const segments = halalSegments(useFeature('halal-places'), useFeature('halal-scanner'));
  const [chosen, setChosen] = useState<HalalSegment | null>(null);
  const segment =
    segments.find((candidate) => candidate === (chosen ?? params.segment)) ?? segments[0];
  const labels: Record<HalalSegment, string> = {
    places: t('halal.places'),
    products: t('halal.products'),
    scanner: t('halal.scanner'),
  };
  const control =
    segments.length > 1 ? (
      <SegmentedControl
        value={segment}
        options={segments.map((value) => ({ value, label: labels[value] }))}
        onChange={setChosen}
      />
    ) : null;

  if (segment == null) return null;

  return (
    <Screen padded={false} edges={[]} maxWidth={segment === 'scanner' ? null : undefined}>
      {segment === 'scanner' ? (
        <>
          {control && <View style={{ padding: spacing.lg }}>{control}</View>}
          <HalalScanner />
        </>
      ) : (
        <HalalList segment={segment} control={control} />
      )}
    </Screen>
  );
}
