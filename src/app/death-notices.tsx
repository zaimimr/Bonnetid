import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Redirect } from 'expo-router';
import { PostHogMaskView } from 'posthog-react-native';
import { useDeathNotices, useMosques } from '@/api/queries';
import type { DeathNotice } from '@/api/types';
import {
  AppText,
  Card,
  EmptyState,
  InlineLink,
  Screen,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { useOptInFeature } from '@/hooks/useFeature';
import { useRefresh } from '@/hooks/useRefresh';
import {
  deathNoticesInCity,
  janazahPlace,
  janazahWhen,
  needsMosqueNames,
  phoneHref,
  phoneLabel,
  visibleDeathNotices,
} from '@/lib/deathNotices';
import { formatGregorianLong } from '@/lib/hijri';
import { t } from '@/lib/i18n';
import { useSettings } from '@/store/settings';
import { spacing } from '@/theme/tokens';

type Scope = 'all' | 'city';

function NoticeCard({ notice, place }: { notice: DeathNotice; place: string | null }) {
  const clock = useClock();
  const when = janazahWhen(notice.janazah_at);
  const phone = phoneHref(notice.contact_phone);

  return (
    <PostHogMaskView>
      <Card rounded="xl" style={{ gap: spacing.md }}>
        <View style={{ gap: spacing.xxs }}>
          <AppText size="xl" weight="bold">
            {when
              ? `${formatGregorianLong(new Date(when.year, when.monthIndex, when.day))} · ${clock(when.time)}`
              : t('more.deathNotices.timeNotSet')}
          </AppText>
          {place && (
            <AppText size="lg" weight="semibold">
              {place}
            </AppText>
          )}
        </View>

        <View style={{ gap: spacing.xxs }}>
          <AppText weight="semibold">{notice.name}</AppText>
          {notice.age != null && (
            <AppText tone="textSecondary">{t('more.deathNotices.age', { age: notice.age })}</AppText>
          )}
        </View>

        {notice.message && <AppText>{notice.message}</AppText>}

        {notice.burial_place && (
          <View style={{ gap: spacing.xxs }}>
            <AppText size="sm" tone="textSecondary">
              {t('more.deathNotices.burial')}
            </AppText>
            <AppText>{notice.burial_place}</AppText>
          </View>
        )}

        {(notice.contact_name || notice.contact_phone) && (
          <View style={{ gap: spacing.xxs }}>
            <AppText size="sm" tone="textSecondary">
              {t('more.deathNotices.contact')}
            </AppText>
            {notice.contact_name && <AppText>{notice.contact_name}</AppText>}
            {notice.contact_phone &&
              (phone ? (
                <InlineLink
                  label={phoneLabel(notice.contact_phone)}
                  icon="phone"
                  onPress={() => Linking.openURL(phone).catch(() => {})}
                />
              ) : (
                <AppText>{phoneLabel(notice.contact_phone)}</AppText>
              ))}
          </View>
        )}
      </Card>
    </PostHogMaskView>
  );
}

function DeathNoticesList() {
  const [now] = useState(() => new Date());
  const [scope, setScope] = useState<Scope>('all');
  const notices = useDeathNotices({ enabled: true });
  const { refreshing, onRefresh } = useRefresh();
  const city = useSettings((state) =>
    state.location?.mode === 'norway' ? state.location : state.homeLocation,
  );

  const visible = visibleDeathNotices(notices.data ?? [], now);
  const shown = scope === 'city' && city ? deathNoticesInCity(visible, city.iso) : visible;
  const mosques = useMosques({ enabled: needsMosqueNames(visible) });

  return (
    <Screen scroll edges={[]} refreshing={refreshing} onRefresh={onRefresh}>
      <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
        {city && visible.length > 0 && (
          <SegmentedControl
            value={scope}
            options={[
              { value: 'all', label: t('more.deathNotices.all') },
              { value: 'city', label: city.name },
            ]}
            onChange={setScope}
          />
        )}
        {notices.isPending ? (
          <Skeleton height={160} rounded="lg" />
        ) : shown.length === 0 ? (
          <EmptyState message={t('more.deathNotices.empty')} icon="star-and-crescent" />
        ) : (
          shown.map((notice) => (
            <NoticeCard key={notice.id} notice={notice} place={janazahPlace(notice, mosques.data)} />
          ))
        )}
      </View>
    </Screen>
  );
}

export default function DeathNoticesScreen() {
  const enabled = useOptInFeature('death-notices');
  if (!enabled) return <Redirect href="/" />;
  return <DeathNoticesList />;
}
