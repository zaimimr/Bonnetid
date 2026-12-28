import { useCallback, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { FeatureGate } from '@/components/FeatureGate';
import { Disclaimer } from '@/components/halal/Disclaimer';
import { AppText, Button, EmptyState, Screen } from '@/components/ui';
import { isValidBarcode } from '@/api/openFoodFacts';
import { normalizeScannedBarcode } from '@/lib/barcode';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import { useScanHistory } from '@/store/halalScans';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

export default function ScannerRoute() {
  return (
    <FeatureGate flag="halal-scanner">
      <ScannerScreen />
    </FeatureGate>
  );
}

function ScannerScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [active, setActive] = useState(true);
  const lastScan = useRef<string | null>(null);
  const historyCount = useScanHistory((state) => state.entries.length);

  useFocusEffect(
    useCallback(() => {
      lastScan.current = null;
      setActive(true);
      return () => setActive(false);
    }, []),
  );

  const onBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      const barcode = normalizeScannedBarcode(result.data, result.type);
      if (lastScan.current === barcode || !isValidBarcode(barcode)) return;
      lastScan.current = barcode;
      setActive(false);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      track('halal_barcode_scanned', { type: result.type });
      router.push({ pathname: '/scan/[barcode]', params: { barcode } });
    },
    [router],
  );

  if (!permission) return null;

  if (!permission.granted) {
    return (
      <Screen>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.lg }}>
          <EmptyState message={t('halal.cameraNeeded')} icon="camera" />
          <Button
            label={permission.canAskAgain ? t('halal.allowCamera') : t('halal.openSettings')}
            onPress={() => {
              if (permission.canAskAgain) void requestPermission();
              else Linking.openSettings().catch(() => {});
            }}
            style={{ alignSelf: 'center' }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} edges={[]} maxWidth={null}>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
            onBarcodeScanned={active ? onBarcodeScanned : undefined}
          />
          <View style={[StyleSheet.absoluteFill, styles.frameLayer]} pointerEvents="none">
            <View style={[styles.window, { borderColor: theme.colors.cameraInk }]} />
            <View style={[styles.hint, { backgroundColor: theme.colors.cameraScrim }]}>
              <AppText size="sm" weight="semibold" color={theme.colors.cameraInk} align="center">
                {t('halal.frameHint')}
              </AppText>
            </View>
          </View>
        </View>

        <View
          style={{
            backgroundColor: theme.colors.surface,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.lg,
            paddingBottom: spacing.xl + insets.bottom,
            gap: spacing.md,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}>
          <Disclaimer compact />
          <Button
            label={historyCount > 0 ? t('halal.historyCount', { count: historyCount }) : t('halal.history')}
            variant="secondary"
            fullWidth
            onPress={() => router.push('/scan-history')}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  frameLayer: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  window: {
    width: '78%',
    aspectRatio: 1.6,
    borderRadius: radius.lg,
    borderWidth: 3,
  },
  hint: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    maxWidth: '80%',
  },
});
