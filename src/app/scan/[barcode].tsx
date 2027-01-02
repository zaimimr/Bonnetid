import { useEffect, useMemo } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { FeatureGate } from '@/components/FeatureGate';
import { Disclaimer } from '@/components/halal/Disclaimer';
import { FindingList } from '@/components/halal/FindingList';
import { VerdictHeader } from '@/components/halal/VerdictHeader';
import { Icon } from '@/components/icons';
import {
  AppText,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  SectionHeader,
  Skeleton,
} from '@/components/ui';
import {
  OFF_ADD_PRODUCT_URL,
  OFF_EDIT_PRODUCT_URL,
  OFF_PRODUCT_URL,
  isValidBarcode,
  ProductNotFoundError,
  RateLimitedError,
  type ScannedProduct,
} from '@/api/openFoodFacts';
import { useScannedProduct } from '@/api/queries';
import { evaluateIngredients, type HalalVerdictResult } from '@/lib/halalVerdict';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import { useScanHistory } from '@/store/halalScans';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

function openLink(url: string) {
  Linking.openURL(url).catch(() => {});
}

export default function ScanResultRoute() {
  return (
    <FeatureGate flag="halal-scanner">
      <ScanResultScreen />
    </FeatureGate>
  );
}

function ScanResultScreen() {
  const { barcode, source } = useLocalSearchParams<{ barcode: string; source?: string }>();
  const revisit = source === 'history';
  const code = String(barcode ?? '');
  const { data, isPending, error, refetch } = useScannedProduct(code);
  const recordScan = useScanHistory((state) => state.recordScan);
  const missing = error instanceof ProductNotFoundError;

  const result = useMemo<HalalVerdictResult | null>(() => {
    if (!data) return null;
    return evaluateIngredients({
      text: data.ingredientsText,
      language: data.ingredientsLanguage,
      tags: data.ingredientTags,
    });
  }, [data]);

  useEffect(() => {
    if (!data || !result || revisit) return;
    recordScan({
      barcode: data.barcode,
      name: data.name,
      brand: data.brand,
      verdict: result.verdict,
      at: Date.now(),
    });
    track('halal_verdict_shown', { verdict: result.verdict, basis: result.basis });
  }, [data, result, revisit, recordScan]);

  useEffect(() => {
    if (!missing || revisit) return;
    recordScan({ barcode: code, name: null, brand: null, verdict: null, at: Date.now() });
    track('halal_product_missing');
  }, [missing, revisit, code, recordScan]);

  if (data && result) return <ResultView product={data} result={result} />;

  if (missing || !isValidBarcode(code)) return <UnknownProductView barcode={code} />;

  if (isPending && !error) {
    return (
      <Screen scroll edges={[]}>
        <View style={{ gap: spacing.lg, marginTop: spacing.lg }}>
          <Skeleton height={120} rounded="xl" />
          <Skeleton height={80} rounded="lg" />
          <Skeleton height={80} rounded="lg" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll edges={[]}>
      <ErrorState
        message={error instanceof RateLimitedError ? t('halal.rateLimited') : t('halal.unreachable')}
        onRetry={() => refetch()}
      />
    </Screen>
  );
}

function UnknownProductView({ barcode }: { barcode: string }) {
  const router = useRouter();

  return (
    <Screen scroll edges={[]}>
      <View style={{ gap: spacing.md }}>
        <EmptyState message={t('halal.productMissing')} icon="barcode" />
        <AppText size="sm" tone="textMuted" tabular align="center">
          {barcode}
        </AppText>
        <Button
          label={t('halal.addProduct')}
          fullWidth
          onPress={() => {
            track('halal_add_product_opened');
            openLink(`${OFF_ADD_PRODUCT_URL}${barcode}`);
          }}
        />
        <Button label={t('halal.scanAgain')} variant="secondary" fullWidth onPress={() => router.back()} />
      </View>
    </Screen>
  );
}

function ResultView({ product, result }: { product: ScannedProduct; result: HalalVerdictResult }) {
  const theme = useTheme();

  return (
    <Screen scroll edges={[]}>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg }}>
        <ProductSummary product={product} />

        <VerdictHeader result={result} />

        <Disclaimer />

        {result.findings.length > 0 ? (
          <View>
            <SectionHeader title={t('halal.why')} />
            <FindingList findings={result.findings} />
          </View>
        ) : null}

        {result.unrecognised.length > 0 ? (
          <Card rounded="lg">
            <View style={{ gap: spacing.sm }}>
              <AppText weight="semibold">{t('halal.unrecognised')}</AppText>
              <AppText size="sm" tone="textSecondary">
                {result.unrecognised.map((tag) => tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')).join(', ')}
              </AppText>
            </View>
          </Card>
        ) : null}

        {product.ingredientsText.length > 0 ? (
          <Card rounded="lg">
            <View style={{ gap: spacing.sm }}>
              <AppText weight="semibold">{t('halal.ingredients')}</AppText>
              <AppText size="sm" tone="textSecondary">
                {product.ingredientsText}
              </AppText>
            </View>
          </Card>
        ) : null}

        <Card rounded="lg" padding="md">
          <ListRow
            title={t('halal.fixIngredients')}
            leading={<Icon name="arrow-square-out" size={20} color={theme.colors.primary} />}
            chevron
            onPress={() => {
              track('halal_report_opened');
              openLink(`${OFF_EDIT_PRODUCT_URL}${product.barcode}`);
            }}
          />
          <Divider />
          <ListRow
            title={t('halal.openSource')}
            leading={<Icon name="info" size={20} color={theme.colors.primary} />}
            chevron
            onPress={() => openLink(`${OFF_PRODUCT_URL}${product.barcode}`)}
          />
        </Card>
      </View>
    </Screen>
  );
}

function ProductSummary({ product }: { product: ScannedProduct }) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      {product.imageUrl ? (
        <Image
          source={{ uri: product.imageUrl }}
          style={{
            width: 64,
            height: 64,
            borderRadius: radius.md,
            backgroundColor: theme.colors.surfaceSunken,
          }}
          contentFit="contain"
        />
      ) : null}
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <AppText size="lg" weight="bold" heading>
          {product.name ?? t('halal.barcode', { barcode: product.barcode })}
        </AppText>
        <AppText size="sm" tone="textMuted">
          {[product.brand, product.quantity].filter(Boolean).join(' · ') || product.barcode}
        </AppText>
      </View>
    </View>
  );
}
