import { useEffect, useMemo } from 'react';
import { ActionSheetIOS, Linking, Platform, Pressable, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Icon } from '@/components/icons';
import { useMosque, useMosqueGuide, useMosqueJamatPeriods, usePrayerTimes } from '@/api/queries';
import { toPreference, useEffectiveAsrMethod } from '@/hooks/useEffectiveAsrMethod';
import { isJamatStale, isJummahStale } from '@/lib/dataStaleness';
import { useEidPeriod } from '@/hooks/useEidPeriod';
import { useRefresh } from '@/hooks/useRefresh';
import { useClock } from '@/hooks/useClock';
import { calendarExportAvailable, useMosqueCalendarExport } from '@/hooks/useMosqueCalendarExport';
import { useFontScale, scaleWidth } from '@/hooks/useFontScale';
import { useResponsive } from '@/hooks/useResponsive';
import type { Mosque, MosqueJamat } from '@/api/types';
import { MosqueAnnouncement } from '@/components/mosque/MosqueAnnouncement';
import { MosqueLogo } from '@/components/mosque/MosqueLogo';
import { MosqueSelectAction } from '@/components/mosque/MosqueSelectAction';
import { AppText, Badge, Card, Divider, ErrorState, ListRow, Screen, SectionHeader, Skeleton } from '@/components/ui';
import { openVipps } from '@/lib/mosqueDonations';
import { mosqueAddressLine } from '@/lib/mosqueAddress';
import { guideKnownEmpty } from '@/lib/mosqueGuide';
import { useFeature } from '@/hooks/useFeature';
import { track } from '@/lib/telemetry';
import { useIsCalculatedMode, useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import {
  adhanTimesFromSchedule,
  buildDaySchedule,
  jamatTimesForDate,
  mosqueJamatForDate,
  PRAYER_LABELS,
} from '@/lib/prayerSchedule';
import { eidPrayerTitle, formatGregorianShort } from '@/lib/hijri';
import { MOON_SIGHTING_NOTE } from '@/lib/hijriSeason';
import { JUMMAH_MISSING_FOR_MOSQUE } from '@/lib/jummahCopy';
import { separateJumuahMosque } from '@/lib/jumuahMosque';
import { osloDateKey, osloDayKey, osloDayStart, osloTimeToLocalClock } from '@/lib/time';
import { useNow } from '@/hooks/useNow';
import { TimeCell, TimeCellRow, useTimeColumnWidth } from '@/components/prayer/TimeCell';
import { isRTL, t } from '@/lib/i18n';

const ASR_METHOD_LABELS: Record<Mosque['asr_method'], string | null> = {
  IRN: t('mosque.asrIsCalculatedWith'),
  SHADOW_1X: t('mosque.asrIsCalculatedWith2'),
  SHADOW_2X: t('mosque.asrIsCalculatedWith3'),
  WUSTA: t('mosque.asrIsCalculatedWith4'),
  NONE: null,
};

const ADMIN_URL = 'https://main-admin.bonnetider.eu';
const ADHAN = t('mosque.adhan');
const JAMAAT = t('mosque.jamaat');
const JUMUAH = t('mosque.jumuah');

export default function MosqueDetailScreen() {
  const { orgNr } = useLocalSearchParams<{ orgNr: string }>();
  const { data: mosque, isLoading, isError, refetch } = useMosque(orgNr);
  const { refreshing, onRefresh } = useRefresh();

  return (
    <Screen scroll edges={[]} refreshing={refreshing} onRefresh={onRefresh}>
      <Stack.Screen options={{ title: mosque?.name ?? '' }} />

      {isLoading && (
        <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
          <Skeleton height={120} rounded="xl" />
          <Skeleton height={220} rounded="xl" />
        </View>
      )}

      {isError && <ErrorState onRetry={refetch} />}

      {mosque && <MosqueDetail mosque={mosque} />}
    </Screen>
  );
}

const JAMAT_PRAYERS = ['fajr', 'duhr', 'asr', 'maghrib', 'isha'] as const;

function MosqueDetail({ mosque }: { mosque: Mosque }) {
  const theme = useTheme();
  const router = useRouter();
  const donationEnabled = useFeature('mosque-donation');
  const khutbahEnabled = useFeature('khutbah');
  const { scale, isStacked } = useFontScale();
  const { isWide } = useResponsive();
  const stacked = isStacked && !isWide;
  const columnWidth = scaleWidth(useTimeColumnWidth(), scale);
  const clock = useClock();
  const selectedMosque = useSettings((state) => state.mosque);
  const setMosque = useSettings((state) => state.setMosque);
  const calculated = useIsCalculatedMode();
  const isMine = selectedMosque?.orgNr === mosque.org_nr;
  const jumuahMosque = separateJumuahMosque(
    selectedMosque,
    useSettings((state) => state.jumuahMosque),
  );
  const setJumuahMosque = useSettings((state) => state.setJumuahMosque);
  const isJumuahMine = jumuahMosque?.orgNr === mosque.org_nr;
  const canChooseForJumuah =
    selectedMosque != null && (isMine ? jumuahMosque != null : !isJumuahMine);
  const eidPeriod = useEidPeriod();
  const showEidSection = eidPeriod != null && mosque.show_eid;
  const eidTimes = showEidSection ? mosque.eid_prayers : [];
  const eidTitle = eidPeriod ? eidPrayerTitle(eidPeriod) : '';
  const markAnnouncementRead = useSettings((state) => state.markAnnouncementRead);

  useEffect(() => {
    if (mosque.announcement) markAnnouncementRead(mosque.org_nr, mosque.announcement);
  }, [mosque.org_nr, mosque.announcement, markAnnouncementRead]);

  const now = useNow(60_000);
  const guideEnabled = useFeature('mosque-guide');
  const cachedGuide = useMosqueGuide(mosque.org_nr, { enabled: false });
  const showGuide =
    guideEnabled &&
    !mosque.map_only &&
    !guideKnownEmpty(cachedGuide.data, cachedGuide.dataUpdatedAt, now.getTime());
  const today = useMemo(() => osloDayStart(now), [now]);
  const jamatPeriods = useMosqueJamatPeriods(mosque.org_nr);
  const { jamat, jummah } = mosqueJamatForDate(mosque, jamatPeriods.data, osloDateKey(today));
  const month = usePrayerTimes(
    mosque.location_iso ?? '',
    today.getFullYear(),
    today.getMonth() + 1,
    { enabled: mosque.location_iso != null },
  );
  const day = month.data?.find((row) => row.date === osloDayKey(today));
  const fallbackAsr = useEffectiveAsrMethod();
  const asrPreference = toPreference(mosque.asr_method) ?? fallbackAsr;
  const adhanTimes = useMemo(
    () => adhanTimesFromSchedule(day ? buildDaySchedule(day, today, asrPreference) : []),
    [day, today, asrPreference],
  );
  const jamatTimes = jamatTimesForDate(
    jamat,
    osloDateKey(today),
    adhanTimes,
    jummah,
    now,
  );

  const jamatRows = JAMAT_PRAYERS.map((name) => ({
    name,
    adhan: adhanTimes[name] ?? null,
    jamat: jamatTimes[name] ?? null,
  })).filter((row) => row.adhan != null || row.jamat != null);
  const hasJamatTimes = jamatRows.some((row) => row.jamat != null);
  const exportCalendar = useMosqueCalendarExport(mosque, today, asrPreference);

  const chooseMosque = () => {
    setMosque({ orgNr: mosque.org_nr, name: mosque.name });
    track('mosque_selected', { orgNr: mosque.org_nr, method: 'detail' });
  };

  const chooseForJumuah = () => {
    setJumuahMosque({ orgNr: mosque.org_nr, name: mosque.name });
    track('jumuah_mosque_selected', { orgNr: mosque.org_nr, method: 'detail' });
  };

  const openDirections = async () => {
    if (!mosque.lat || !mosque.lon) return;
    const label = encodeURIComponent(mosque.name);
    const coords = `${mosque.lat},${mosque.lon}`;
    if (Platform.OS !== 'ios') {
      Linking.openURL(`geo:0,0?q=${coords}(${label})`).catch(() => {});
      return;
    }
    const candidates = [
      { name: 'Apple Maps', url: `maps:?daddr=${coords}&q=${label}` },
      { name: 'Google Maps', url: `comgooglemaps://?daddr=${coords}` },
      { name: 'Waze', url: `waze://?ll=${coords}&navigate=yes` },
    ];
    const installed = [candidates[0]];
    for (const candidate of candidates.slice(1)) {
      if (await Linking.canOpenURL(candidate.url).catch(() => false)) {
        installed.push(candidate);
      }
    }
    if (installed.length === 1) {
      Linking.openURL(installed[0].url).catch(() => {});
      return;
    }
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: mosque.name,
        options: [...installed.map((app) => app.name), t('mosque.cancel')],
        cancelButtonIndex: installed.length,
      },
      (index) => {
        if (index < installed.length) {
          Linking.openURL(installed[index].url).catch(() => {});
        }
      },
    );
  };

  return (
    <View style={{ marginTop: spacing.lg, gap: spacing.lg }}>
      <Card rounded="xl">
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
          <MosqueLogo uri={mosque.logo} size="lg" />
          <View style={{ flex: 1, gap: spacing.sm }}>
            <AppText size="xl" weight="bold" heading>
              {mosque.name}
            </AppText>
            {mosque.address ? (
              <Pressable
                onPress={openDirections}
                disabled={!mosque.lat || !mosque.lon}
                hitSlop={spacing.xs}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Icon name="map-pin" size={16} color={theme.colors.primary} />
                <AppText
                  size="sm"
                  tone={mosque.lat && mosque.lon ? 'primary' : 'textSecondary'}
                  style={{ flex: 1 }}>
                  {mosqueAddressLine(mosque.address, mosque.post)}
                </AppText>
              </Pressable>
            ) : null}
            {mosque.info ? (
              <AppText size="sm" tone="textMuted">
                {mosque.info}
              </AppText>
            ) : null}
            {ASR_METHOD_LABELS[mosque.asr_method] && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Icon name="clock" size={16} color={theme.colors.textMuted} />
                <AppText size="sm" tone="textSecondary" style={{ flex: 1 }}>
                  {ASR_METHOD_LABELS[mosque.asr_method]}
                </AppText>
              </View>
            )}
            {!calculated && (
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  columnGap: spacing.sm,
                  rowGap: spacing.sm,
                }}>
                <MosqueSelectAction
                  mosqueName={mosque.name}
                  selected={isMine}
                  onSelect={chooseMosque}
                />
                {(isJumuahMine || (canChooseForJumuah && jummah.length > 0)) && (
                  <MosqueSelectAction
                    kind="jumuah"
                    mosqueName={mosque.name}
                    selected={isJumuahMine}
                    onSelect={chooseForJumuah}
                  />
                )}
              </View>
            )}
          </View>
        </View>
      </Card>

      {mosque.announcement && (
        <Card rounded="xl">
          <MosqueAnnouncement text={mosque.announcement} />
        </Card>
      )}

      {showGuide && (
        <Card padding="sm" rounded="xl">
          <ListRow
            title={t('mosque.guide.title')}
            leading={<Icon name="camera" size={20} color={theme.colors.primary} />}
            trailing={<Icon name="caret-right" size={18} color={theme.colors.textMuted} />}
            onPress={() =>
              router.push({ pathname: '/mosque-guide/[orgNr]', params: { orgNr: mosque.org_nr } })
            }
            style={{ paddingHorizontal: spacing.md }}
          />
        </Card>
      )}
      {!mosque.map_only && khutbahEnabled && (
        <Card padding="sm" rounded="xl">
          <ListRow
            title={t('mosque.khutbah')}
            leading={<Icon name="book-open" size={20} color={theme.colors.primary} />}
            chevron
            onPress={() => router.push({ pathname: '/khutbah/[orgNr]', params: { orgNr: mosque.org_nr } })}
            style={{ paddingHorizontal: spacing.md }}
          />
        </Card>
      )}

      {!mosque.map_only && donationEnabled && (
        <View>
          <SectionHeader title={t('mosque.supportTheMosque')} />
          <Card padding="sm" rounded="xl">
            <ListRow
              title={t('mosque.donateWithVipps')}
              subtitle={
                mosque.vipps_number && !mosque.vipps_url
                  ? t('mosque.opensVippsNumber', { vipps_number: mosque.vipps_number })
                  : t('mosque.opensVipps')
              }
              leading={<Icon name="heart" size={20} color={theme.colors.primary} />}
              trailing={<Icon name="arrow-square-out" size={18} color={theme.colors.textMuted} />}
              onPress={() => {
                track('mosque_donation_opened', { source: 'detail' });
                openVipps(mosque);
              }}
              style={{ paddingHorizontal: spacing.md }}
            />
          </Card>
        </View>
      )}

      {jamatRows.length > 0 && (
        <View>
          <SectionHeader
            title={t('mosque.prayerTimesToday')}
            subtitle={jamatSubtitle(jamat)}
          />
          <Card padding="sm" rounded="xl">
            {!stacked && hasJamatTimes && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: spacing.md,
                  paddingTop: spacing.sm,
                  paddingBottom: spacing.xs,
                  gap: spacing.md,
                }}>
                <View style={{ flex: 1 }} />
                <AppText
                  size="xs"
                  weight="medium"
                  tone="textMuted"
                  align={isRTL() ? 'left' : 'right'}
                  style={{ width: columnWidth }}>
                  {ADHAN}
                </AppText>
                <AppText
                  size="xs"
                  weight="medium"
                  tone="textMuted"
                  align={isRTL() ? 'left' : 'right'}
                  style={{ width: columnWidth }}>
                  {JAMAAT}
                </AppText>
              </View>
            )}
            {jamatRows.map((row, index) => {
              const times = (
                <>
                  <TimeCell
                    value={row.adhan ?? '–'}
                    label={hasJamatTimes ? ADHAN : ''}
                    stacked={stacked}
                    width={columnWidth}
                  />
                  {hasJamatTimes && (
                    <TimeCell
                      value={row.jamat ?? '–'}
                      label={JAMAAT}
                      stacked={stacked}
                      width={columnWidth}
                      weight="semibold"
                      tone={row.jamat ? 'primary' : 'textMuted'}
                    />
                  )}
                </>
              );
              return (
                <View
                  key={row.name}
                  style={{
                    flexDirection: stacked ? 'column' : 'row',
                    alignItems: stacked ? 'stretch' : 'center',
                    gap: stacked ? spacing.xs : spacing.md,
                    paddingVertical: spacing.md,
                    paddingHorizontal: spacing.md,
                    borderBottomWidth: index === jamatRows.length - 1 ? 0 : 1,
                    borderBottomColor: theme.colors.border,
                  }}>
                  <AppText weight="medium" style={stacked ? undefined : { flex: 1 }}>
                    {PRAYER_LABELS[row.name]}
                  </AppText>
                  {stacked ? <TimeCellRow>{times}</TimeCellRow> : times}
                </View>
              );
            })}
            {hasJamatTimes && isJamatStale(jamat, now) && (
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: spacing.sm,
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.md,
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.border,
                }}>
                <AppText size="xs" weight="medium" tone="textMuted">
                  {JAMAAT}
                </AppText>
                <Badge label={t('mosque.maybeOutdated')} variant="neutral" />
              </View>
            )}
          </Card>
        </View>
      )}

      {showEidSection && (
        <View>
          <SectionHeader title={eidTitle} />
          {eidTimes.length === 0 ? (
            <Card padding="lg" rounded="xl">
              <AppText size="sm" tone="textSecondary">
                {t('mosque.hasNotAddedTimes', { name: mosque.name })}
              </AppText>
            </Card>
          ) : (
            <Card padding="sm" rounded="xl">
              {eidTimes.map((time, index) => (
                <ListRow
                  key={`${time}-${index}`}
                  title={eidTimes.length > 1 ? `${eidTitle} ${index + 1}` : eidTitle}
                  leading={
                    <Icon name="sparkle" size={20} color={theme.colors.primary} />
                  }
                  trailing={
                    <AppText weight="semibold" tabular>
                      {clock(time)}
                    </AppText>
                  }
                  style={{
                    paddingHorizontal: spacing.md,
                    borderBottomWidth: index === eidTimes.length - 1 ? 0 : 1,
                    borderBottomColor: theme.colors.border,
                  }}
                />
              ))}
            </Card>
          )}
          <AppText size="xs" tone="textMuted" style={{ marginTop: spacing.sm }}>
            {MOON_SIGHTING_NOTE}
          </AppText>
        </View>
      )}

      {mosque.jummah.length === 0 && (
        <View>
          <SectionHeader title={JUMUAH} />
          <Card rounded="xl">
            <AppText size="sm" tone="textSecondary">
              {JUMMAH_MISSING_FOR_MOSQUE}
            </AppText>
          </Card>
        </View>
      )}

      {mosque.jummah.length > 0 && (
        <View>
          <SectionHeader
            title={JUMUAH}
            subtitle={jummahSubtitle(mosque.jummah)}
            trailing={
              isJummahStale(mosque.jummah, mosque.jamat, now) ? (
                <Badge label={t('mosque.maybeOutdated')} variant="neutral" />
              ) : undefined
            }
          />
          <Card padding="sm" rounded="xl">
            {mosque.jummah.map((entry, index) => (
              <ListRow
                key={entry.id}
                title={
                  mosque.jummah.length > 1
                    ? `${JUMUAH} ${index + 1}`
                    : t('mosque.fridayPrayer')
                }
                trailing={
                  <AppText weight="semibold" tabular>
                    {clock(osloTimeToLocalClock(today, entry.jummah) ?? entry.jummah)}
                  </AppText>
                }
                style={{
                  paddingHorizontal: spacing.md,
                  borderBottomWidth: index === mosque.jummah.length - 1 ? 0 : 1,
                  borderBottomColor: theme.colors.border,
                }}
              />
            ))}
          </Card>
        </View>
      )}

      {(mosque.contact_name || mosque.contact_phone || mosque.contact_email || mosque.homepage) && (
        <View>
          <SectionHeader title={t('mosque.contact')} />
          <Card padding="sm" rounded="xl">
            {mosque.contact_name && (
              <ListRow
                title={mosque.contact_name}
                leading={<Icon name="user" size={20} color={theme.colors.primary} />}
                style={{ paddingHorizontal: spacing.md }}
              />
            )}
            {mosque.contact_phone && (
              <ListRow
                title={mosque.contact_phone}
                leading={<Icon name="phone" size={20} color={theme.colors.primary} />}
                onPress={() => Linking.openURL(`tel:${mosque.contact_phone}`).catch(() => {})}
                style={{ paddingHorizontal: spacing.md }}
              />
            )}
            {mosque.contact_email && (
              <ListRow
                title={mosque.contact_email}
                leading={<Icon name="envelope-simple" size={20} color={theme.colors.primary} />}
                onPress={() => Linking.openURL(`mailto:${mosque.contact_email}`).catch(() => {})}
                style={{ paddingHorizontal: spacing.md }}
              />
            )}
            {mosque.homepage && (
              <ListRow
                title={mosque.homepage.replace(/^https?:\/\//i, '')}
                leading={<Icon name="globe" size={20} color={theme.colors.primary} />}
                onPress={() => Linking.openURL(mosque.homepage!).catch(() => {})}
                style={{ paddingHorizontal: spacing.md }}
              />
            )}
          </Card>
        </View>
      )}

      <Card padding="sm" rounded="xl">
        {calendarExportAvailable && mosque.location_iso && jamatRows.length > 0 && (
          <>
            <ListRow
              title={t('mosque.addToCalendar')}
              leading={<Icon name="calendar-blank" size={20} color={theme.colors.primary} />}
              trailing={<Icon name="caret-right" size={18} color={theme.colors.textMuted} />}
              onPress={exportCalendar}
              style={{ paddingHorizontal: spacing.md }}
            />
            <Divider />
          </>
        )}
        <ListRow
          title={t('mosque.reportWrongTime')}
          leading={<Icon name="warning-circle" size={20} color={theme.colors.primary} />}
          trailing={<Icon name="caret-right" size={18} color={theme.colors.textMuted} />}
          onPress={() =>
            router.push({
              pathname: '/feedback',
              params: {
                mosque: mosque.name,
                orgNr: mosque.org_nr,
                times: [
                  ...jamatRows.map((row) => `${row.name} ${row.adhan ?? '-'}/${row.jamat ?? '-'}`),
                  ...mosque.jummah.map((entry) => `Jumuah ${entry.jummah}`),
                ].join(', '),
              },
            })
          }
          style={{ paddingHorizontal: spacing.md }}
        />
        <Divider />
        <ListRow
          title={t('mosque.areYouMosqueAdmin')}
          leading={<Icon name="gear-six" size={20} color={theme.colors.primary} />}
          trailing={<Icon name="arrow-square-out" size={18} color={theme.colors.textMuted} />}
          onPress={() => {
            track('mosque_admin_opened');
            Linking.openURL(ADMIN_URL).catch(() => {});
          }}
          style={{ paddingHorizontal: spacing.md }}
        />
      </Card>
    </View>
  );
}

function jummahSubtitle(jummah: Mosque['jummah']): string | undefined {
  const latest = jummah
    .map((entry) => (entry.updated_at ? new Date(entry.updated_at) : null))
    .filter((date): date is Date => date != null && !Number.isNaN(date.getTime()))
    .sort((a, b) => b.getTime() - a.getTime())[0];
  if (!latest) return undefined;
  return t('mosque.updated', { updatedLabel: `${formatGregorianShort(latest)} ${latest.getFullYear()}` });
}

function jamatSubtitle(jamat: MosqueJamat | null | undefined): string | undefined {
  const lines: string[] = [];
  if (jamat?.start_date && jamat.end_date) {
    lines.push(
      t('mosque.jamaatTimesApplyTo', { start_date: jamat.start_date, end_date: jamat.end_date }),
    );
  }
  const updated = jamat?.updated_at ? new Date(jamat.updated_at) : null;
  if (updated && !Number.isNaN(updated.getTime())) {
    const updatedLabel = `${formatGregorianShort(updated)} ${updated.getFullYear()}`;
    lines.push(
      t('mosque.updated', { updatedLabel }),
    );
  }
  return lines.length > 0 ? lines.join('\n') : undefined;
}
