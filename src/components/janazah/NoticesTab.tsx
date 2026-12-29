import { Fragment, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useDeathNotices, useMosques } from '@/api/queries';
import { Chip } from '@/components/tasbih/Chip';
import {
  AppText,
  Card,
  Divider,
  EmptyState,
  InlineLink,
  SectionHeader,
  Skeleton,
} from '@/components/ui';
import {
  activeFilterValue,
  filterDeathNotices,
  janazahDayOffset,
  janazahMosque,
  janazahPlace,
  needsMosqueNames,
  noticeCities,
  noticeSources,
  splitDeathNotices,
} from '@/lib/deathNotices';
import { t } from '@/lib/i18n';
import { spacing } from '@/theme/tokens';
import { NoticeCard, PastNoticeRow } from './NoticeCard';

const HEADER = { marginTop: spacing.sm, marginBottom: 0 };

function FilterChips({
  allLabel,
  values,
  selected,
  onSelect,
}: {
  allLabel: string;
  values: string[];
  selected: string | null;
  onSelect: (value: string | null) => void;
}) {
  if (values.length < 2) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.sm }}>
      <Chip label={allLabel} selected={selected === null} onPress={() => onSelect(null)} />
      {values.map((value) => (
        <Chip key={value} label={value} selected={selected === value} onPress={() => onSelect(value)} />
      ))}
    </ScrollView>
  );
}

export function NoticesTab() {
  const router = useRouter();
  const [now] = useState(() => new Date());
  const [chosenCity, setChosenCity] = useState<string | null>(null);
  const [chosenSource, setChosenSource] = useState<string | null>(null);
  const notices = useDeathNotices({ enabled: true });

  const sections = splitDeathNotices(notices.data ?? [], now);
  const all = [...sections.upcoming, ...sections.recent];
  const cities = noticeCities(all);
  const sources = noticeSources(all);
  const filter = {
    city: activeFilterValue(chosenCity, cities),
    source: activeFilterValue(chosenSource, sources),
  };
  const upcoming = filterDeathNotices(sections.upcoming, filter);
  const recent = filterDeathNotices(sections.recent, filter);
  const mosques = useMosques({ enabled: needsMosqueNames(sections.upcoming) });

  return (
    <View style={{ gap: spacing.md }}>
      <FilterChips
        allLabel={t('janazah.allCities')}
        values={cities}
        selected={filter.city}
        onSelect={setChosenCity}
      />
      <FilterChips
        allLabel={t('janazah.allSources')}
        values={sources}
        selected={filter.source}
        onSelect={setChosenSource}
      />

      {notices.isPending ? (
        <Skeleton height={160} rounded="lg" />
      ) : upcoming.length + recent.length === 0 ? (
        <EmptyState message={t('janazah.empty')} icon="star-and-crescent" />
      ) : (
        <>
          {upcoming.length > 0 && <SectionHeader title={t('janazah.upcoming')} style={HEADER} />}
          {upcoming.map((notice) => (
            <NoticeCard
              key={notice.id}
              notice={notice}
              dayOffset={janazahDayOffset(notice.janazah_at, now)}
              place={janazahPlace(notice, mosques.data)}
              mosque={janazahMosque(notice, mosques.data)}
            />
          ))}
          {recent.length > 0 && (
            <>
              <SectionHeader title={t('janazah.recent')} style={HEADER} />
              <Card padding="sm" rounded="xl">
                {recent.map((notice, index) => (
                  <Fragment key={notice.id}>
                    {index > 0 && <Divider />}
                    <PastNoticeRow notice={notice} />
                  </Fragment>
                ))}
              </Card>
            </>
          )}
        </>
      )}

      <View>
        <AppText size="sm" tone="textSecondary">
          {t('janazah.correction')}
        </AppText>
        <InlineLink
          label={t('janazah.correctionLink')}
          icon="envelope-simple"
          onPress={() =>
            router.push({ pathname: '/feedback', params: { text: t('janazah.correctionDraft') } })
          }
        />
      </View>
    </View>
  );
}
