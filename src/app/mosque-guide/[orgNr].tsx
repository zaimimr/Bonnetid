import { useEffect } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useMosqueGuide } from '@/api/queries';
import type { MosqueGuideKind } from '@/api/types';
import { FeatureGate } from '@/components/FeatureGate';
import { AppText, Card, EmptyState, Screen, Skeleton } from '@/components/ui';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const KIND_LABELS: Record<MosqueGuideKind, string> = {
  entrance: t('mosque.guide.kind.entrance'),
  entrance_women: t('mosque.guide.kind.entrance_women'),
  wudu: t('mosque.guide.kind.wudu'),
  wudu_women: t('mosque.guide.kind.wudu_women'),
  prayer_hall: t('mosque.guide.kind.prayer_hall'),
  prayer_hall_women: t('mosque.guide.kind.prayer_hall_women'),
  parking: t('mosque.guide.kind.parking'),
  accessibility: t('mosque.guide.kind.accessibility'),
  other: t('mosque.guide.kind.other'),
};

export default function MosqueGuideScreen() {
  return (
    <FeatureGate flag="mosque-guide">
      <MosqueGuide />
    </FeatureGate>
  );
}

function MosqueGuide() {
  const theme = useTheme();
  const { orgNr } = useLocalSearchParams<{ orgNr: string }>();
  const { data: photos, isLoading } = useMosqueGuide(orgNr);

  useEffect(() => {
    track('mosque_guide_opened', { orgNr });
  }, [orgNr]);

  return (
    <Screen scroll edges={[]}>
      {isLoading ? (
        <View style={{ marginTop: spacing.lg, gap: spacing.lg }}>
          <Skeleton height={240} rounded="xl" />
          <Skeleton height={240} rounded="xl" />
        </View>
      ) : !photos || photos.length === 0 ? (
        <EmptyState message={t('mosque.guide.empty')} icon="camera" />
      ) : (
        <View style={{ marginTop: spacing.lg, gap: spacing.lg }}>
          {photos.map((photo) => (
            <Card key={photo.id} rounded="xl" style={{ gap: spacing.md }}>
              <Image
                source={{ uri: photo.image_url }}
                style={{
                  width: '100%',
                  aspectRatio: photo.aspect,
                  borderRadius: radius.lg,
                  backgroundColor: theme.colors.surfaceSunken,
                }}
                contentFit="cover"
                cachePolicy="memory-disk"
                accessibilityLabel={KIND_LABELS[photo.kind]}
              />
              <View style={{ gap: spacing.xxs }}>
                <AppText weight="semibold">{KIND_LABELS[photo.kind]}</AppText>
                {photo.caption ? (
                  <AppText size="sm" tone="textSecondary">
                    {photo.caption}
                  </AppText>
                ) : null}
              </View>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
