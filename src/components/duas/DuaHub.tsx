import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AFTER_PRAYER_ID } from '@/lib/tasbih';
import { t } from '@/lib/i18n';
import { useMosque, useMosqueJamatPeriods } from '@/api/queries';
import { Icon } from '@/components/icons';
import { DuaArt } from '@/components/duas/DuaArt';
import { ArabicText } from '@/components/duas/ArabicText';
import { AppText, Card, IconTile, ListRow } from '@/components/ui';
import { useActiveDayKeys } from '@/hooks/useActiveDay';
import { useEidMode } from '@/hooks/useEidMode';
import { useFeature, useOptInFeature } from '@/hooks/useFeature';
import { useHijriSeasonNow } from '@/hooks/useHijriSeason';
import { useMosquePresence } from '@/hooks/useMosquePresence';
import { usePrayerDay } from '@/hooks/usePrayerDay';
import { zoneFor } from '@/hooks/usePrayerMonth';
import {
  DUA_CATEGORIES,
  daytimeDuaCategory,
  duaCategoryForNow,
  isDaytimeCategory,
  duasIn,
  type DuaCategory,
  type DuaCategoryId,
} from '@/lib/duas';
import { adhanTimesFromSchedule, jamatTimesForDate, mosqueJamatForDate } from '@/lib/prayerSchedule';
import { wallClockToDate } from '@/lib/time';
import { useActiveLocation } from '@/store/settings';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const FEATURED_HEIGHT = 132;
const FEATURED_COMPACT_HEIGHT = 88;

export function FeaturedCategoryCard({
  category,
  compact = false,
}: {
  category: DuaCategory;
  compact?: boolean;
}) {
  const router = useRouter();
  const preview = compact ? undefined : duasIn(category.id)[0];
  const height = compact ? FEATURED_COMPACT_HEIGHT : FEATURED_HEIGHT;
  return (
    <Card
      rounded="xl"
      elevated={!compact}
      accessibilityLabel={`${t('duas.now')}, ${category.title}`}
      style={{ padding: 0, overflow: 'hidden' }}
      onPress={() => router.push({ pathname: '/duas', params: { category: category.id } })}>
      <View
        style={{
          minHeight: height,
          padding: spacing.lg,
          gap: spacing.xxs,
          justifyContent: compact ? 'center' : 'flex-start',
        }}>
        <DuaArt id={category.id} height={height} />
        <AppText size="sm" tone="textMuted">
          {t('duas.now')}
        </AppText>
        <AppText size="lg" weight="semibold">
          {category.title}
        </AppText>
      </View>
      {preview && (
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
          <ArabicText>{preview.arabic}</ArabicText>
        </View>
      )}
    </Card>
  );
}

function CategoryTile({ category, onPress }: { category: DuaCategory; onPress: () => void }) {
  return (
    <Card
      rounded="xl"
      padding="md"
      onPress={onPress}
      style={{ flex: 1, minHeight: 150, overflow: 'hidden', gap: spacing.xxs }}>
      <DuaArt id={category.id} height={110} />
      <AppText weight="semibold">{category.title}</AppText>
      <AppText size="sm" tone="textMuted" tabular>
        {duasIn(category.id).length}
      </AppText>
    </Card>
  );
}

export function TasbihRow({ from }: { from?: string }) {
  const router = useRouter();
  const theme = useTheme();
  return (
    <Card padding="sm" rounded="xl">
      <ListRow
        title={t('duas.tasbih')}
        leading={
          <IconTile>
            <Icon name="tasbih" size={22} color={theme.colors.primary} />
          </IconTile>
        }
        chevron
        onPress={() =>
          from
            ? router.push({ pathname: '/tasbih-count', params: { series: AFTER_PRAYER_ID, from } })
            : router.push('/tasbih')
        }
        style={{ paddingHorizontal: spacing.md }}
      />
    </Card>
  );
}

function pairs<T>(items: T[]): T[][] {
  return items.flatMap((item, index) => (index % 2 === 0 ? [items.slice(index, index + 2)] : []));
}

function useHubCategories() {
  const { now, status } = useHijriSeasonNow();
  const eidMode = useEidMode();
  const { nextPrayer, todaySchedule } = usePrayerDay(now);
  const presence = useMosquePresence();
  const location = useActiveLocation();
  const daytimeEnabled = useOptInFeature('dua-morning-evening');
  const { isoDate } = useActiveDayKeys(now);
  const presenceDetails = useMosque(presence?.mosque.org_nr ?? '', { enabled: presence != null });
  const presencePeriods = useMosqueJamatPeriods(presence?.mosque.org_nr ?? '', {
    enabled: presence != null,
  });
  const presenceJamat = mosqueJamatForDate(presenceDetails.data, presencePeriods.data, isoDate);
  const current = nextPrayer?.current ?? null;
  const jamatClock = current
    ? jamatTimesForDate(
        presenceJamat.jamat,
        isoDate,
        adhanTimesFromSchedule(todaySchedule),
        presenceJamat.jummah,
        now,
      )[current.name]
    : null;
  const jamatAt = jamatClock ? wallClockToDate(isoDate, jamatClock, zoneFor(location)) : null;

  const visible = DUA_CATEGORIES.filter(
    (entry) =>
      (daytimeEnabled || !isDaytimeCategory(entry.id)) &&
      (!entry.season ||
        entry.season === status?.id ||
        (entry.season === 'eid' && (status != null || eidMode != null))),
  );
  const nowId =
    duaCategoryForNow({
      eid: eidMode != null,
      sinceAdhanMs: current ? now.getTime() - current.date.getTime() : null,
      jamatAfterAdhanMs: current && jamatAt ? jamatAt.getTime() - current.date.getTime() : null,
      atMosque: presence != null,
      activeSeason: status?.isActive ? status.id : null,
    }) ?? (daytimeEnabled ? daytimeDuaCategory(todaySchedule, now.getTime()) : null);
  const featured = visible.find((entry) => entry.id === nowId) ?? null;
  return { featured, others: visible.filter((entry) => entry.id !== featured?.id) };
}

export function DuaHub() {
  const router = useRouter();
  const tasbihEnabled = useFeature('tasbih');
  const { featured, others } = useHubCategories();
  const open = (id: DuaCategoryId) => router.push({ pathname: '/duas', params: { category: id } });

  return (
    <View style={{ gap: spacing.lg, marginTop: spacing.lg }}>
      {featured && <FeaturedCategoryCard category={featured} />}

      {tasbihEnabled && <TasbihRow />}

      {pairs(others).map((row) => (
        <View key={row[0].id} style={{ flexDirection: 'row', gap: spacing.md }}>
          {row.map((entry) => (
            <CategoryTile key={entry.id} category={entry} onPress={() => open(entry.id)} />
          ))}
        </View>
      ))}
    </View>
  );
}
