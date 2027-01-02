import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Share, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useHijriMonth, useMosque, useMosqueJamatPeriods, useSpecialDates } from '@/api/queries';
import { AfterPrayerCard } from '@/components/duas/AfterPrayerCard';
import { NextPrayerHero } from '@/components/prayer/NextPrayerHero';
import { IrnSourceLine } from '@/components/prayer/IrnSourceLine';
import { JamatCheckedRow } from '@/components/prayer/JamatCheckedRow';
import { ExtraTimesTodayCard } from '@/components/prayer/ExtraTimesTodayCard';
import { PrayerRowSheet } from '@/components/prayer/PrayerRowSheet';
import { PrayerTimesCard } from '@/components/prayer/PrayerTimesCard';
import { nightKind } from '@/lib/lowSun';
import { EventCard } from '@/components/calendar/EventCard';
import { MosqueAnnouncement } from '@/components/mosque/MosqueAnnouncement';
import { MosquePresenceCard } from '@/components/mosque/MosquePresenceCard';
import { EidNearbyCard } from '@/components/eid/EidNearbyCard';
import { SupportReplyCard } from '@/components/feedback/SupportReplyCard';
import { HomeTipCard } from '@/components/explore/HomeTipCard';
import { NotificationCheckCard } from '@/components/notifications/NotificationCheckCard';
import { EidLeaveCard } from '@/components/season/EidLeaveCard';
import { FastingHomeCard } from '@/components/season/FastingHomeCard';
import { SeasonCard } from '@/components/season/SeasonCard';
import { NightCard } from '@/components/season/NightCard';
import { HomeEditor, HomeEditorHeader } from '@/components/customization/HomeEditor';
import { HomeShortcuts } from '@/components/customization/HomeShortcuts';
import {
  AppText,
  Badge,
  Card,
  enterUp,
  ErrorState,
  InlineLink,
  NoTimesState,
  Screen,
  SectionHeader,
  Skeleton,
} from '@/components/ui';
import { useActiveDayKeys } from '@/hooks/useActiveDay';
import { useClockStyle } from '@/hooks/useClock';
import { useEidMode } from '@/hooks/useEidMode';
import { useEidPrayers } from '@/hooks/useEidPrayers';
import { useMosquePresence } from '@/hooks/useMosquePresence';
import { useNow } from '@/hooks/useNow';
import { useTimezoneNote } from '@/hooks/useTimezoneNote';
import { useVerticalFold } from '@/hooks/useWindowGeometry';
import { ASIDE_HOME_BLOCKS, shownHomeBlocks, type HomeBlockId } from '@/lib/customization';
import { usePrayerDay } from '@/hooks/usePrayerDay';
import { zoneFor } from '@/hooks/usePrayerMonth';
import { useRefresh } from '@/hooks/useRefresh';
import { useReviewPrompt } from '@/hooks/useReviewPrompt';
import { SHARE_STORE_URL } from '@/lib/appIdentity';
import { formatGregorianLong, formatHijri, monthYearLabel } from '@/lib/hijri';
import { shownMosqueTimesStale } from '@/lib/dataStaleness';
import { jummahSlotFor } from '@/lib/jummah';
import { adhanTimesFromSchedule, jamatTimesForDate, mosqueJamatForDate } from '@/lib/prayerSchedule';
import { buildPrayerShareText, prayerToShare } from '@/lib/prayerShare';
import { track, trackError } from '@/lib/telemetry';
import { carriedPrayer, statusOf } from '@/lib/prayerLog';
import { isoDateIsJumuahEveOrDay, parseDayKey } from '@/lib/time';
import { spacing } from '@/theme/tokens';
import { useHomeEdit } from '@/store/homeEdit';
import { usePrayerLog } from '@/store/prayerLog';
import { usePrayerMark } from '@/hooks/usePrayerMark';
import {
  useActiveLocation,
  useActiveMosque,
  useExemptMode,
  usePrayerTrackerEnabled,
  useSettings,
  useUnreadAnnouncement,
} from '@/store/settings';
import { PostHogMaskView } from 'posthog-react-native';
import { t } from '@/lib/i18n';

const UPCOMING_EVENT_COUNT = 3;

export default function HomeScreen() {
  const router = useRouter();
  useReviewPrompt();
  const now = useNow();
  const clockStyle = useClockStyle();
  const location = useActiveLocation();
  const calculated = location.mode === 'calculated';
  const mosque = useActiveMosque();
  const {
    today: todayRow,
    yesterday: yesterdayRow,
    tomorrow: tomorrowRow,
    todaySchedule,
    nextPrayer,
    isLoading,
    isError,
    refetch,
  } = usePrayerDay(now);
  const { refreshing, onRefresh } = useRefresh();
  const fold = useVerticalFold();
  const homeLayout = useSettings((state) => state.homeLayout);
  const editing = useHomeEdit((state) => state.editing);
  const openEditor = useHomeEdit((state) => state.open);
  const scrollRef = useAnimatedRef<any>();
  const timezoneNote = useTimezoneNote(now);
  const { dayKey, isoDate: todayIso } = useActiveDayKeys(now);
  const today = useMemo(() => parseDayKey(dayKey), [dayKey]);

  const hijriMonth = useHijriMonth(today.getFullYear(), today.getMonth() + 1);
  const mosqueDetails = useMosque(mosque?.orgNr ?? '', { enabled: mosque != null });
  const jamatPeriods = useMosqueJamatPeriods(mosque?.orgNr ?? '', { enabled: mosque != null });
  const presence = useMosquePresence();
  const specialsThisYear = useSpecialDates(today.getFullYear());
  const specialsNextYear = useSpecialDates(today.getFullYear() + 1);

  const todayHijri = hijriMonth.data?.find((day) => day.gregorian_date === todayIso);
  const hijriText = todayHijri
    ? formatHijri(todayHijri.hijri_date, todayHijri.hijri_month_text)
    : '';

  const mosqueIso = mosqueDetails.data?.location_iso;
  const mosqueInLocation = mosqueIso == null || mosqueIso === location.iso;
  const { jamat: todayJamat, jummah: jummahTimes } = mosqueJamatForDate(
    mosqueDetails.data,
    jamatPeriods.data,
    todayIso,
  );
  const unreadAnnouncement = useUnreadAnnouncement(
    mosque?.orgNr,
    mosqueDetails.data?.announcement,
  );
  const myAnnouncement = presence?.mosque.org_nr !== mosque?.orgNr ? unreadAnnouncement : null;
  const eidMode = useEidMode();
  const eidKey = eidMode ? `${eidMode.eid}:${eidMode.phase}` : null;
  useEffect(() => {
    if (!eidKey) return;
    const [eid, phase] = eidKey.split(':');
    track('eid_mode_viewed', { eid, phase });
  }, [eidKey]);
  const eidPrayers = useEidPrayers(
    calculated ? null : eidMode,
    mosqueDetails.data ?? null,
    now,
  );
  const jamatTimes = jamatTimesForDate(
    mosqueInLocation ? todayJamat : null,
    todayIso,
    mosqueInLocation ? adhanTimesFromSchedule(todaySchedule) : {},
    jummahTimes,
    now,
  );
  const stale = shownMosqueTimesStale(
    {
      jamat: mosque != null && mosqueInLocation ? todayJamat : null,
      hasJamatTimes: Object.values(jamatTimes).some(Boolean),
      jummah: mosque != null && mosqueInLocation ? jummahTimes : [],
    },
    now,
  );

  const trackerEnabled = usePrayerTrackerEnabled();
  const exempt = useExemptMode();
  const prayerLog = usePrayerLog((state) => state.log);
  const markPrayer = usePrayerMark();
  const [carriedOpen, setCarriedOpen] = useState(false);
  const carried =
    trackerEnabled && !exempt ? carriedPrayer(nextPrayer?.current, todaySchedule, todayIso) : null;
  const carriedPrayed = carried != null && statusOf(prayerLog, carried.isoDate, carried.name) === 'prayed';
  const current = trackerEnabled && !exempt ? nextPrayer?.current : null;
  const currentPrayed =
    current != null &&
    statusOf(prayerLog, carried?.isoDate ?? todayIso, current.name) === 'prayed';
  const carriedLabel = carried ? t('prayer.yesterdayLabel', { label: carried.label }) : '';

  const sharing = useRef(false);
  const sharePrayer = async () => {
    if (!nextPrayer || sharing.current) return;
    sharing.current = true;
    const shared = prayerToShare(
      nextPrayer,
      todaySchedule,
      stale.jamat ? {} : jamatTimes,
      now,
      jummahSlotFor(todayIso, jummahTimes)?.at ?? null,
    );
    const message = buildPrayerShareText({
      shared,
      place: location.name,
      mosqueName: mosque?.name ?? null,
      clockStyle,
      storeUrl: SHARE_STORE_URL,
    });
    try {
      const result = await Share.share({ message });
      if (result.action === Share.dismissedAction) return;
      track('prayer_shared', {
        prayer: shared.entry.name,
        jamat: shared.jamatTime != null,
        tomorrow: shared.tomorrow,
      });
    } catch (error) {
      trackError(error, 'prayer_share');
    } finally {
      sharing.current = false;
    }
  };

  const upcomingEvents = useMemo(() => {
    const all = [...(specialsThisYear.data ?? []), ...(specialsNextYear.data ?? [])];
    return all
      .filter((event) => event.gregorian_date >= todayIso)
      .slice(0, UPCOMING_EVENT_COUNT);
  }, [specialsThisYear.data, specialsNextYear.data, todayIso]);

  const blocks: Record<HomeBlockId, ReactNode> = {
    'next-prayer': (
      <>
        {(nextPrayer || eidPrayers.hero) && (
          <NextPrayerHero
            nextPrayer={nextPrayer}
            eidPrayer={eidPrayers.hero}
            now={now}
            hijriText={hijriText}
            gregorianText={formatGregorianLong(today)}
            onPressDate={() =>
              router.push({ pathname: '/day/[date]', params: { date: todayIso } })
            }
            onShare={editing ? undefined : sharePrayer}
            mark={
              carried && !editing
                ? { prayed: carriedPrayed, label: carriedLabel, onPress: () => setCarriedOpen(true) }
                : null
            }
          />
        )}
        <EidNearbyCard mosques={eidPrayers.nearby} />
        <EidLeaveCard now={now} />
      </>
    ),
    shortcuts: <HomeShortcuts editing={editing} />,
    'after-prayer': (
      <AfterPrayerCard now={now} schedule={todaySchedule} currentPrayed={currentPrayed} />
    ),
    announcement: mosque && myAnnouncement && (
      <Card
        rounded="xl"
        padding="md"
        onPress={() =>
          router.push({ pathname: '/mosque/[orgNr]', params: { orgNr: mosque.orgNr } })
        }>
        <MosqueAnnouncement
          title={t('home.announcementFrom', { name: mosque.name })}
          text={myAnnouncement}
          compact
          chevron
        />
      </Card>
    ),
    season: <SeasonCard />,
    night: (
      <NightCard
        now={now}
        onPress={(isoDate) =>
          router.push({ pathname: '/day/[date]', params: { date: isoDate } })
        }
      />
    ),
    'prayer-times': todaySchedule.length > 0 && (
      <View>
        <PostHogMaskView>
          <SectionHeader
            title={t('home.todaySPrayerTimes')}
            subtitle={
              mosque && mosqueInLocation ? `${location.name} · ${mosque.name}` : location.name
            }
            trailing={calculated ? <Badge label={t('home.localTimes')} variant="neutral" /> : undefined}
            style={timezoneNote ? { marginBottom: spacing.xs } : undefined}
          />
        </PostHogMaskView>
        {timezoneNote && (
          <AppText size="xs" tone="textMuted" style={{ marginBottom: spacing.md }}>
            {timezoneNote}
          </AppText>
        )}
        <PrayerTimesCard
          schedule={todaySchedule}
          highlightedName={
            nextPrayer?.current && todaySchedule.includes(nextPrayer.current)
              ? nextPrayer.current.name
              : undefined
          }
          mosqueName={mosque?.name}
          mosqueNote={
            mosqueInLocation
              ? undefined
              : t('home.theMosqueIsIn', { name: mosque?.name ?? t('common.theMosque') })
          }
          jamatTimes={jamatTimes}
          jummah={jummahTimes}
          jamatStale={stale.jamat}
          jummahStale={stale.jummah}
          onPressMosque={() => {
            if (!mosque) return;
            if (mosqueInLocation) {
              router.push({ pathname: '/mosque/[orgNr]', params: { orgNr: mosque.orgNr } });
            } else {
              router.push('/mosque-picker');
            }
          }}
          onSelectMosque={calculated ? undefined : () => router.push('/mosque-picker')}
          onOpenNotificationSettings={() => router.push('/settings-notifications')}
          onFindJumuah={
            calculated || !isoDateIsJumuahEveOrDay(todayIso)
              ? undefined
              : () => {
                  track('jumuah_nearby_opened');
                  router.push({ pathname: '/mosques', params: { jumuah: '1' } });
                }
          }
          statusDate={todayIso}
          nightKind={calculated ? 'normal' : nightKind(location.lat, todayIso)}
          now={now}
        />
        {mosque && mosqueInLocation && <JamatCheckedRow orgNr={mosque.orgNr} now={now} />}
        {!calculated && <IrnSourceLine style={{ marginTop: spacing.md }} />}
      </View>
    ),
    fasting: <FastingHomeCard now={now} />,
    'extra-times': (
      <ExtraTimesTodayCard
        day={todayRow}
        previousDay={yesterdayRow}
        nextDay={tomorrowRow}
        date={today}
        zone={zoneFor(location)}
        now={now}
        irnTimes={!calculated}
        onPress={() => router.push({ pathname: '/day/[date]', params: { date: todayIso } })}
      />
    ),
    'special-days': upcomingEvents.length > 0 && (
      <View>
        <SectionHeader title={t('home.upcomingSpecialDays')} />
        <View style={{ gap: spacing.md }}>
          {upcomingEvents.map((event) => (
            <EventCard
              key={event.gregorian_date + event.special_date_name}
              event={event}
              onPress={() =>
                router.push({
                  pathname: '/day/[date]',
                  params: { date: event.gregorian_date },
                })
              }
            />
          ))}
        </View>
      </View>
    ),
  };

  const longPress = Gesture.LongPress()
    .minDuration(500)
    .runOnJS(true)
    .onStart(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      openEditor('long_press');
    });

  useEffect(() => {
    if (!editing) return;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [editing, scrollRef]);

  const render = (ids: HomeBlockId[]) =>
    ids.map((id) => <Fragment key={id}>{blocks[id]}</Fragment>);
  const shown = shownHomeBlocks(homeLayout);
  const main = fold && !editing ? shown.filter((id) => !ASIDE_HOME_BLOCKS.includes(id)) : shown;
  const aside = fold && !editing ? shown.filter((id) => ASIDE_HOME_BLOCKS.includes(id)) : [];

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={onRefresh}
      scrollRef={scrollRef}
      header={editing ? <HomeEditorHeader /> : undefined}
      aside={
        aside.length > 0 ? (
          <View style={{ marginTop: spacing.lg, gap: spacing.lg }}>{render(aside)}</View>
        ) : undefined
      }>
      {editing ? (
        <Animated.View key="edit" entering={enterUp()} style={{ marginTop: spacing.lg }}>
          <HomeEditor blocks={blocks} scrollRef={scrollRef} />
        </Animated.View>
      ) : (
        <GestureDetector gesture={longPress}>
          <Animated.View
            key="view"
            entering={enterUp()}
            style={{ marginTop: spacing.lg, gap: spacing.lg }}>
            <MosquePresenceCard />

            <SupportReplyCard source="home" />

            <NotificationCheckCard />

            <HomeTipCard />

            {isLoading && <Skeleton height={220} rounded="xl" />}

            {isError && <ErrorState onRetry={refetch} />}

            {!isLoading && !isError && todaySchedule.length === 0 && (
              <NoTimesState period={monthYearLabel(today)} onRetry={refetch} />
            )}

            {render(main)}

            <View style={{ alignItems: 'center' }}>
              <InlineLink
                label={t('customize.customize')}
                icon="sliders-horizontal"
                onPress={() => openEditor('link')}
              />
            </View>
          </Animated.View>
        </GestureDetector>
      )}
      {carried && carriedOpen && (
        <PrayerRowSheet
          label={carriedLabel}
          time={carried.time}
          onClose={() => setCarriedOpen(false)}
          prayed={{
            value: carriedPrayed,
            onChange: (value) => markPrayer(carried.isoDate, carried.name, value ? 'prayed' : null),
          }}
        />
      )}
    </Screen>
  );
}
