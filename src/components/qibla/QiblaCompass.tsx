import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '@/components/icons';
import { t } from '@/lib/i18n';
import { AppText } from '@/components/ui';
import { useQiblaAligned } from '@/hooks/useQiblaAligned';
import { useResponsive } from '@/hooks/useResponsive';
import { dialRotation, turnDirection } from '@/lib/compassHeading';
import { formatAccuracy, isBearingTrustworthy } from '@/lib/geo';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const MAX_COMPASS_SIZE = 340;
const MIN_COMPASS_SIZE = 180;
const POINTER_WIDTH = 34;
const POINTER_HEIGHT = 24;
const POINTER_OVERLAP = 6;
const MARKER_SIZE = 56;
const DIAL_BORDER = 4;

const CARDINALS = [
  { label: t('qibla.n'), angle: 0 },
  { label: t('qibla.e'), angle: 90 },
  { label: t('qibla.s'), angle: 180 },
  { label: t('qibla.w'), angle: 270 },
];

function UprightLabel({
  rotation,
  angle,
  offset,
  children,
}: {
  rotation: SharedValue<number>;
  angle: number;
  offset: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: offset }, { rotate: `${-angle - rotation.value}deg` }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export type QiblaCompassProps = {
  heading: number | null;
  qiblaBearing: number;
  uncertaintyDegrees?: number;
  accuracyM?: number | null;
};

export function QiblaCompass({
  heading,
  qiblaBearing,
  uncertaintyDegrees = 0,
  accuracyM = null,
}: QiblaCompassProps) {
  const theme = useTheme();
  const { paneWidth, height } = useResponsive();
  const roseRotation = useSharedValue(0);
  const wasAligned = useRef(false);

  const compassSize = Math.round(
    Math.max(MIN_COMPASS_SIZE, Math.min(MAX_COMPASS_SIZE, paneWidth - spacing.xl * 2, height * 0.45)),
  );

  const trustworthy = isBearingTrustworthy(uncertaintyDegrees);
  const isAligned = useQiblaAligned(heading, qiblaBearing, uncertaintyDegrees);
  const instruction =
    heading == null
      ? null
      : isAligned
        ? trustworthy
          ? t('qibla.youAreFacingThe')
          : t('qibla.youArePointingWithin')
        : turnDirection(heading, qiblaBearing) === 'left'
          ? t('qibla.turnLeft')
          : t('qibla.turnRight');

  useEffect(() => {
    if (heading == null) return;
    roseRotation.set(withTiming(dialRotation(roseRotation.get(), heading), { duration: 200 }));
  }, [heading, roseRotation]);

  useEffect(() => {
    if (isAligned && !wasAligned.current) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    wasAligned.current = isAligned;
  }, [isAligned]);

  const kaabaStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-qiblaBearing - roseRotation.value}deg` }],
  }));

  const roseStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${roseRotation.value}deg` }],
  }));

  const stateColor = isAligned ? theme.colors.primary : theme.colors.textPrimary;

  return (
    <View style={{ alignItems: 'center', gap: spacing.xl }}>
      <View style={{ alignItems: 'center' }}>
        <Svg
          width={POINTER_WIDTH}
          height={POINTER_HEIGHT}
          style={{ marginBottom: -POINTER_OVERLAP, zIndex: 2 }}>
          <Path
            d={`M 0 0 L ${POINTER_WIDTH} 0 L ${POINTER_WIDTH / 2} ${POINTER_HEIGHT} Z`}
            fill={stateColor}
          />
        </Svg>
        <Animated.View
          style={[
            {
              width: compassSize,
              height: compassSize,
              borderRadius: compassSize / 2,
              borderWidth: DIAL_BORDER,
              borderColor: isAligned ? theme.colors.primary : theme.colors.borderStrong,
              backgroundColor: isAligned ? theme.colors.primarySoft : theme.colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            },
            roseStyle,
          ]}>
          {CARDINALS.map((cardinal) => (
            <View
              key={cardinal.label}
              style={{
                position: 'absolute',
                width: compassSize,
                height: compassSize,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: `${cardinal.angle}deg` }],
              }}>
              <UprightLabel
                rotation={roseRotation}
                angle={cardinal.angle}
                offset={-compassSize * 0.2}>
                <AppText
                  size="md"
                  weight={cardinal.angle === 0 ? 'bold' : 'medium'}
                  tone={cardinal.angle === 0 ? 'danger' : 'textMuted'}
                  maxFontSizeMultiplier={1.2}>
                  {cardinal.label}
                </AppText>
              </UprightLabel>
            </View>
          ))}

          <View
            style={{
              position: 'absolute',
              width: compassSize,
              height: compassSize,
              alignItems: 'center',
              transform: [{ rotate: `${qiblaBearing}deg` }],
            }}>
            <Animated.View
              style={[
                {
                  marginTop: spacing.sm,
                  width: MARKER_SIZE,
                  height: MARKER_SIZE,
                  borderRadius: radius.full,
                  backgroundColor: theme.colors.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                kaabaStyle,
              ]}>
              <Icon name="cube" size={28} color={theme.colors.onPrimary} />
            </Animated.View>
          </View>

          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: radius.full,
              backgroundColor: theme.colors.borderStrong,
            }}
          />
        </Animated.View>
      </View>

      <View style={{ alignItems: 'center', gap: spacing.xs }}>
        {instruction && (
          <AppText
            size="xxl"
            weight="bold"
            heading
            align="center"
            tone={isAligned ? 'primary' : 'textPrimary'}
            accessibilityLiveRegion="polite">
            {instruction}
          </AppText>
        )}
        <AppText size="lg" weight="semibold" tabular>
          {Math.round(qiblaBearing)}°
        </AppText>
        <AppText size="sm" tone="textMuted" align="center">
          {t('qibla.qiblaDirectionFromYour')}
        </AppText>
        {!trustworthy && accuracyM != null && (
          <AppText size="sm" tone="notice" align="center">
            {t('qibla.yourLocationIsUncertain', { accuracy: formatAccuracy(accuracyM), degrees: Math.round(uncertaintyDegrees) })}
          </AppText>
        )}
      </View>
    </View>
  );
}
