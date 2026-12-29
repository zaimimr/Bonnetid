import { useMemo, useState } from 'react';
import { FlatList, Linking, Platform, View } from 'react-native';
import { useHalalPlaces, useHalalProducts } from '@/api/queries';
import type { HalalPlaceKind, HalalProduct } from '@/api/types';
import { AppText, Card, EmptyState, Screen, SegmentedControl, Skeleton, TextField } from '@/components/ui';
import { useFontScale } from '@/hooks/useFontScale';
import { useKnownCoords } from '@/hooks/useKnownCoords';
import { formatDistance } from '@/lib/geo';
import {
  formatCertificateDate,
  halalAddressLine,
  halalMapsUrl,
  visibleHalalPlaces,
  visibleHalalProducts,
  type HalalPlaceWithDistance,
} from '@/lib/halal';
import { intlLocale, t } from '@/lib/i18n';
import { osloDateKey } from '@/lib/time';
import { spacing } from '@/theme/tokens';

type Segment = 'places' | 'products';

const KIND_LABEL: Record<HalalPlaceKind, string> = {
  restaurant: t('halal.kindRestaurant'),
  butcher: t('halal.kindButcher'),
  shop: t('halal.kindShop'),
  bakery: t('halal.kindBakery'),
  producer: t('halal.kindProducer'),
};

const kindLabel = (kind: HalalPlaceKind) => KIND_LABEL[kind];

const LIST_STYLE = {
  paddingHorizontal: spacing.lg,
  paddingBottom: spacing.xxxl,
  gap: spacing.md,
} as const;

function validTo(date: string | null): string | null {
  const formatted = formatCertificateDate(date, intlLocale());
  return formatted ? t('halal.certifiedTo', { date: formatted }) : null;
}

function PlaceCard({ item }: { item: HalalPlaceWithDistance }) {
  const { place, distance } = item;
  const { isStacked } = useFontScale();
  const url = halalMapsUrl(place, Platform.OS);
  const subtitle = [place.kind ? KIND_LABEL[place.kind] : null, halalAddressLine(place)]
    .filter(Boolean)
    .join(' · ');
  const certified = validTo(place.certified_to);

  return (
    <Card
      rounded="xl"
      onPress={
        url
          ? () => {
              Linking.openURL(url).catch(() => {});
            }
          : undefined
      }>
      <View
        style={{
          flexDirection: isStacked ? 'column' : 'row',
          gap: isStacked ? spacing.xxs : spacing.md,
          alignItems: isStacked ? 'stretch' : 'center',
        }}>
        <View style={{ flex: isStacked ? undefined : 1, gap: spacing.xxs }}>
          <AppText weight="semibold" numberOfLines={2}>
            {place.name}
          </AppText>
          {subtitle ? (
            <AppText size="sm" tone="textMuted" numberOfLines={2}>
              {subtitle}
            </AppText>
          ) : null}
          {place.scope ? (
            <AppText size="sm" tone="textSecondary" numberOfLines={2}>
              {place.scope}
            </AppText>
          ) : null}
          {certified ? (
            <AppText size="xs" tone="textMuted">
              {certified}
            </AppText>
          ) : null}
        </View>
        {distance != null ? (
          <AppText size="sm" tone="textSecondary">
            {formatDistance(distance)}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}

function ProductCard({ product }: { product: HalalProduct }) {
  const subtitle = [product.brand, product.ean].filter(Boolean).join(' · ');
  const certified = validTo(product.certified_to);

  return (
    <Card rounded="xl">
      <View style={{ gap: spacing.xxs }}>
        <AppText weight="semibold" numberOfLines={2}>
          {product.name}
        </AppText>
        {subtitle ? (
          <AppText size="sm" tone="textMuted" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
        {certified ? (
          <AppText size="xs" tone="textMuted">
            {certified}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}

export function HalalList() {
  const [segment, setSegment] = useState<Segment>('places');
  const [queries, setQueries] = useState<Record<Segment, string>>({ places: '', products: '' });
  const query = queries[segment];
  const [todayIso] = useState(() => osloDateKey());
  const coords = useKnownCoords();
  const places = useHalalPlaces({ enabled: true });
  const products = useHalalProducts({ enabled: segment === 'products' });
  const lat = coords?.lat;
  const lon = coords?.lon;

  const visiblePlaces = useMemo(
    () =>
      visibleHalalPlaces(places.data?.items ?? [], {
        query: queries.places,
        todayIso,
        coords: lat != null && lon != null ? { lat, lon } : null,
        kindLabel,
      }),
    [places.data, queries.places, todayIso, lat, lon],
  );

  const visibleProducts = useMemo(
    () => visibleHalalProducts(products.data?.items ?? [], { query: queries.products, todayIso }),
    [products.data, queries.products, todayIso],
  );

  const showingPlaces = segment === 'places';
  const loading = showingPlaces ? places.isLoading : products.isLoading;
  const search = query.trim();
  const emptyMessage = search
    ? t('halal.noMatch', { search })
    : showingPlaces
      ? t('halal.noPlaces')
      : t('halal.noProducts');

  return (
    <Screen padded={false} edges={[]}>
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <SegmentedControl
          value={segment}
          options={[
            { value: 'places', label: t('halal.places') },
            { value: 'products', label: t('halal.products') },
          ]}
          onChange={setSegment}
        />
        <TextField
          value={query}
          onChangeText={(text) => setQueries((current) => ({ ...current, [segment]: text }))}
          placeholder={showingPlaces ? t('halal.searchPlaces') : t('halal.searchProducts')}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>

      {loading ? (
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} height={84} rounded="xl" />
          ))}
        </View>
      ) : showingPlaces ? (
        <FlatList
          data={visiblePlaces}
          keyExtractor={(item) => item.place.id}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={LIST_STYLE}
          renderItem={({ item }) => <PlaceCard item={item} />}
          ListEmptyComponent={<EmptyState message={emptyMessage} />}
        />
      ) : (
        <FlatList
          data={visibleProducts}
          keyExtractor={(item) => item.id}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={LIST_STYLE}
          renderItem={({ item }) => <ProductCard product={item} />}
          ListEmptyComponent={<EmptyState message={emptyMessage} />}
        />
      )}
    </Screen>
  );
}
