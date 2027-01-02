import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Icon, type IconName } from '@/components/icons';
import { CompassAccuracyNotice, CompassWaitingNotice } from '@/components/qibla/CompassAccuracyNotice';
import { QiblaAr } from '@/components/qibla/QiblaAr';
import { QiblaCompass } from '@/components/qibla/QiblaCompass';
import { QiblaHaramNotice } from '@/components/qibla/QiblaHaramNotice';
import { QiblaMap } from '@/components/qibla/QiblaMap';
import { AppText, Card, EmptyState, Screen } from '@/components/ui';
import { useCompassHeading } from '@/hooks/useCompassHeading';
import { useCompassInaccurate } from '@/hooks/useCompassInaccurate';
import { usePreciseCoords } from '@/hooks/usePreciseCoords';
import { useFeature } from '@/hooks/useFeature';
import { useResponsive } from '@/hooks/useResponsive';
import { useScreenRotation } from '@/hooks/useWindowGeometry';
import {
  bearingUncertaintyDegrees,
  distanceKm,
  formatAccuracy,
  formatDistance,
  isInsideHaram,
  KAABA,
  qiblaBearing,
} from '@/lib/geo';
import { normalizeHeading } from '@/lib/compassHeading';
import { track } from '@/lib/telemetry';
import { useTheme } from '@/theme';
import { opacity, radius, spacing } from '@/theme/tokens';
import { useIsCalculatedMode } from '@/store/settings';
import { PostHogMaskView } from 'posthog-react-native';
import { t } from '@/lib/i18n';

type QiblaView = 'compass' | 'map' | '3d';

const CENTERED = { flexGrow: 1, justifyContent: 'center' } as const;

export default function QiblaScreen() {
  const [isFocused, setIsFocused] = useState(true);
  const coords = usePreciseCoords(isFocused);
  const {
    heading,
    accuracy: headingAccuracy,
    permissionDenied,
    screenAligned,
  } = useCompassHeading();
  const compassInaccurate = useCompassInaccurate(headingAccuracy, heading != null);
  const { isLandscape } = useResponsive();
  const rotation = useScreenRotation();
  const screenHeading =
    heading == null
      ? null
      : screenAligned || !isLandscape
        ? heading
        : Platform.OS === 'ios' && rotation != null && rotation !== 0
          ? normalizeHeading(heading + rotation)
          : null;
  const headingUnusable = isLandscape && screenHeading == null;
  const calculated = useIsCalculatedMode();
  const [selectedView, setView] = useState<QiblaView>('compass');
  const arEnabled = useFeature('qibla-ar');
  const view = arEnabled || selectedView !== '3d' ? selectedView : 'compass';

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  const bearing = qiblaBearing(coords.lat, coords.lon);
  const kaabaDistance = distanceKm(coords.lat, coords.lon, KAABA.lat, KAABA.lon);
  const uncertainty = bearingUncertaintyDegrees(coords.accuracyM, kaabaDistance);
  const insideHaram = coords.source === 'gps' && isInsideHaram(kaabaDistance);

  return (
    <Screen
      aside={
        <View style={{ marginTop: spacing.lg, gap: spacing.lg, flex: 1 }}>
          {permissionDenied && view === 'compass' ? (
            <EmptyState
              message={t('qibla.allowLocationAccessTo')}
              icon="compass"
            />
          ) : null}

          {view === 'compass' && !permissionDenied && (
            <ScrollView
              contentContainerStyle={{ flexGrow: 1, paddingBottom: spacing.lg }}
              showsVerticalScrollIndicator={false}>
              {insideHaram ? (
                <View style={CENTERED}>
                  <QiblaHaramNotice distanceKm={kaabaDistance} />
                </View>
              ) : headingUnusable ? (
                <View style={CENTERED}>
                  <RotateNotice bearing={bearing} />
                </View>
              ) : (
                <>
                  <QiblaCompass
                    heading={screenHeading ?? 0}
                    qiblaBearing={bearing}
                    uncertaintyDegrees={uncertainty}
                    accuracyM={coords.accuracyM}
                  />
                  {heading == null ? (
                    <CompassWaitingNotice />
                  ) : compassInaccurate ? (
                    <CompassAccuracyNotice />
                  ) : null}
                  {coords.source === 'settings' && (
                    <AppText
                      size="xs"
                      tone="textMuted"
                      align="center"
                      style={{ marginTop: spacing.lg }}>
                      {calculated
                        ? t('qibla.basedOnTheLocation')
                        : t('qibla.basedOnTheSelected')}
                    </AppText>
                  )}
                </>
              )}
            </ScrollView>
          )}

          {view === 'map' && (
            <PostHogMaskView style={{ flex: 1, marginBottom: spacing.lg }}>
              <QiblaMap
                key={coords.accuracyM == null ? 'place' : 'gps'}
                lat={coords.lat}
                lon={coords.lon}
                heading={screenHeading}
                accuracyM={coords.accuracyM}
                distanceToKaabaKm={kaabaDistance}
              />
            </PostHogMaskView>
          )}

          {view === '3d' &&
            (isLandscape ? (
              <View style={{ flex: 1, justifyContent: 'center' }}>
                <RotateNotice bearing={bearing} />
              </View>
            ) : insideHaram ? (
              <QiblaHaramNotice distanceKm={kaabaDistance} />
            ) : (
              <QiblaAr qiblaBearing={bearing} uncertaintyDegrees={uncertainty} />
            ))}
        </View>
      }>
      <View style={{ marginTop: spacing.lg, gap: spacing.lg }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            columnGap: spacing.md,
            rowGap: spacing.xxs,
          }}>
          <AppText size="xxl" weight="bold" heading>
            {t('qibla.qibla')}
          </AppText>
          <View style={{ alignItems: 'flex-end' }}>
            <AppText size="sm" tone="textMuted">
              {t('qibla.toMakkah', { value: formatDistance(kaabaDistance) })}
            </AppText>
            {coords.accuracyM != null && (
              <AppText size="xs" tone="textMuted">
                {t('qibla.location')} ±{formatAccuracy(coords.accuracyM)}
              </AppText>
            )}
          </View>
        </View>

        <ViewSwitcher
          view={view}
          arEnabled={arEnabled}
          onChange={(next) => {
            setView(next);
            track('qibla_view_changed', { view: next });
          }}
        />

      </View>
    </Screen>
  );
}

function RotateNotice({ bearing }: { bearing: number }) {
  const theme = useTheme();
  return (
    <Card rounded="xl" style={{ alignItems: 'center', gap: spacing.md }}>
      <Icon name="device-mobile" size={32} color={theme.colors.primary} />
      <AppText size="display" weight="bold" heading tabular>
        {Math.round(bearing)}°
      </AppText>
      <AppText tone="textSecondary" align="center">
        {t('qibla.theQiblaIsFrom', { value: Math.round(bearing) })}
      </AppText>
    </Card>
  );
}

function ViewSwitcher({
  view,
  arEnabled,
  onChange,
}: {
  view: QiblaView;
  arEnabled: boolean;
  onChange: (view: QiblaView) => void;
}) {
  const theme = useTheme();

  const options: { value: QiblaView; label: string; icon: IconName }[] = [
    { value: 'compass', label: t('qibla.compass'), icon: 'compass' },
    { value: 'map', label: t('qibla.map'), icon: 'map-trifold' },
    ...(arEnabled ? [{ value: '3d' as const, label: 'AR', icon: 'cube' as const }] : []),
  ];

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: theme.colors.surfaceSunken,
        borderRadius: radius.md,
        padding: spacing.xxs,
        gap: spacing.xxs,
      }}>
      {options.map((option) => {
        const isActive = option.value === view;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: isActive }}
            style={({ pressed }) => [
              {
                flex: 1,
                flexDirection: 'row',
                justifyContent: 'center',
                alignItems: 'center',
                gap: spacing.xs,
                paddingVertical: spacing.md,
                borderRadius: radius.sm,
                backgroundColor: isActive ? theme.colors.segmentActive : 'transparent',
                borderWidth: isActive ? 1 : 0,
                borderColor: theme.colors.border,
              },
              pressed && { opacity: opacity.pressed },
            ]}>
            <Icon
              name={option.icon}
              size={16}
              color={isActive ? theme.colors.primary : theme.colors.textMuted}
            />
            <AppText
              size="sm"
              weight={isActive ? 'semibold' : 'regular'}
              tone={isActive ? 'textPrimary' : 'textMuted'}
              maxFontSizeMultiplier={1.4}
              numberOfLines={1}
              style={{ flexShrink: 1 }}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
