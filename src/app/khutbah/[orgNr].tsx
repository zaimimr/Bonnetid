import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMosqueKhutbahs } from '@/api/queries';
import type { Khutbah, KhutbahRef } from '@/api/types';
import { FeatureGate } from '@/components/FeatureGate';
import { Icon } from '@/components/icons';
import { AppText, Card, EmptyState, PressableScale, Screen, SectionHeader, Skeleton } from '@/components/ui';
import { useRefresh } from '@/hooks/useRefresh';
import { formatGregorianLong } from '@/lib/hijri';
import { t } from '@/lib/i18n';
import { khutbahDate, khutbahDirection } from '@/lib/khutbah';
import { track } from '@/lib/telemetry';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export default function KhutbahRoute() {
  return (
    <FeatureGate flag="khutbah">
      <KhutbahScreen />
    </FeatureGate>
  );
}

function KhutbahScreen() {
  const { orgNr } = useLocalSearchParams<{ orgNr: string }>();
  const { data, isLoading } = useMosqueKhutbahs(orgNr, { enabled: true });
  const { refreshing, onRefresh } = useRefresh();
  const [openId, setOpenId] = useState<string | null>(null);
  const [latest, ...earlier] = data ?? [];

  useEffect(() => {
    track('khutbah_opened', { orgNr });
  }, [orgNr]);

  return (
    <Screen scroll edges={[]} refreshing={refreshing} onRefresh={onRefresh}>
      {isLoading && (
        <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
          <Skeleton height={220} rounded="xl" />
          <Skeleton height={72} rounded="xl" />
        </View>
      )}

      {!isLoading && !latest && <EmptyState icon="book-open" message={t('mosque.khutbahEmpty')} />}

      {latest && (
        <View style={{ marginTop: spacing.lg, gap: spacing.lg }}>
          <Card rounded="xl">
            <View style={{ gap: spacing.md, direction: khutbahDirection(latest) }}>
              <KhutbahHeading khutbah={latest} size="xl" />
              <KhutbahBody khutbah={latest} />
            </View>
          </Card>

          {earlier.length > 0 && (
            <View>
              <SectionHeader title={t('mosque.khutbahEarlier')} />
              <View style={{ gap: spacing.md }}>
                {earlier.map((khutbah) => {
                  const open = openId === khutbah.id;
                  return (
                    <Card key={khutbah.id} rounded="xl">
                      <View style={{ direction: khutbahDirection(khutbah) }}>
                        <PressableScale
                          accessibilityRole="button"
                          accessibilityState={{ expanded: open }}
                          onPress={() => setOpenId(open ? null : khutbah.id)}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                          <View style={{ flex: 1 }}>
                            <KhutbahHeading khutbah={khutbah} size="md" />
                          </View>
                          <CaretIcon open={open} />
                        </PressableScale>
                        {open && (
                          <View style={{ marginTop: spacing.md }}>
                            <KhutbahBody khutbah={khutbah} />
                          </View>
                        )}
                      </View>
                    </Card>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}

function CaretIcon({ open }: { open: boolean }) {
  const theme = useTheme();
  return <Icon name={open ? 'caret-up' : 'caret-down'} size={18} color={theme.colors.textMuted} />;
}

function KhutbahHeading({ khutbah, size }: { khutbah: Khutbah; size: 'xl' | 'md' }) {
  const dateLine = [formatGregorianLong(khutbahDate(khutbah)), khutbah.speaker]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText size={size} weight="bold" heading={size === 'xl'}>
        {khutbah.title}
      </AppText>
      <AppText size="sm" tone="textMuted">
        {dateLine}
      </AppText>
    </View>
  );
}

function KhutbahBody({ khutbah }: { khutbah: Khutbah }) {
  const theme = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      {khutbah.summary && <AppText tone="textSecondary">{khutbah.summary}</AppText>}

      {khutbah.points.length > 0 && (
        <View style={{ gap: spacing.sm }}>
          <AppText size="xs" weight="semibold" tone="primary">
            {t('mosque.khutbahMainPoints')}
          </AppText>
          {khutbah.points.map((point, index) => (
            <View key={index} style={{ flexDirection: 'row', gap: spacing.sm }}>
              <AppText weight="semibold" tone="textMuted" tabular>
                {index + 1}
              </AppText>
              <AppText style={{ flex: 1 }}>{point}</AppText>
            </View>
          ))}
        </View>
      )}

      {khutbah.refs.length > 0 && (
        <View style={{ gap: spacing.sm }}>
          <AppText size="xs" weight="semibold" tone="primary">
            {t('mosque.khutbahReferences')}
          </AppText>
          {khutbah.refs.map((ref, index) => (
            <View
              key={index}
              style={{
                gap: spacing.xxs,
                paddingStart: spacing.md,
                borderStartWidth: 2,
                borderStartColor: theme.colors.border,
              }}>
              <AppText size="sm" weight="semibold">
                {refLabel(ref)}
              </AppText>
              {ref.text && (
                <AppText size="sm" tone="textSecondary">
                  {ref.text}
                </AppText>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function refLabel(ref: KhutbahRef): string {
  const source =
    ref.type === 'quran' ? t('mosque.khutbahQuran') : ref.type === 'hadith' ? t('mosque.khutbahHadith') : '';
  return [source, ref.ref].filter(Boolean).join(' ');
}
