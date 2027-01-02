import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { Icon, type IconName } from '@/components/icons';
import Animated, { FadeIn, FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { t } from '@/lib/i18n';
import { AppText, Button, Card, Divider, ListRow, Screen } from '@/components/ui';
import { IrnSourceLine } from '@/components/prayer/IrnSourceLine';
import { PrayerIcon } from '@/components/prayer/PrayerIcon';
import { useLocations, useMosques } from '@/api/queries';
import type { ApiLocation } from '@/api/types';
import { locationAt, toSavedLocation } from '@/hooks/useAutoLocation';
import { useClock } from '@/hooks/useClock';
import { useFontScale } from '@/hooks/useFontScale';
import { useNow } from '@/hooks/useNow';
import { usePrayerDay } from '@/hooks/usePrayerDay';
import { ASR_METHOD_OPTIONS } from '@/lib/asrMethods';
import {
  findLegacyLocation,
  findLegacyMosque,
  type LegacyPrefill,
} from '@/lib/legacyIrnSettings';
import { PRAYER_LABELS } from '@/lib/prayerSchedule';
import { formatDurationShort } from '@/lib/time';
import { resolvePlace, requestCoords } from '@/hooks/useTravelDetection';
import { isInsideNorwayBounds } from '@/lib/travelMode';
import {
  hasNotificationPermission,
  notificationsSupported,
  requestNotificationPermission,
} from '@/lib/notifications';
import { appVersion, track, trackError } from '@/lib/telemetry';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import {
  DEFAULT_LOCATION,
  NOTIFIABLE_PRAYERS,
  calculatedLocation,
  useActiveLocation,
  useActiveMosque,
  useSettings,
  type NotifiablePrayer,
  type SavedLocation,
} from '@/store/settings';
import { PostHogMaskView } from 'posthog-react-native';
import { useOldAppUpgrade } from '@/hooks/useOldAppUpgrade';
import { readLegacyPrefill } from '@/lib/legacyIrnFiles';
import {
  canScheduleExactAlarms,
  isIgnoringBatteryOptimizations,
  openSystemSettings,
} from '../../../modules/prayer-widget';
import { NewAppWelcome } from './NewAppWelcome';

type StepId = 'welcome' | 'location' | 'mosque' | 'asr' | 'notifications' | 'tracker' | 'ready';

const STEP_ORDER: StepId[] = [
  'welcome',
  'location',
  'mosque',
  'asr',
  'notifications',
  'tracker',
  'ready',
];

const SKIPPED_FOR_UPGRADERS: StepId[] = ['mosque', 'asr', 'tracker'];

const LINE_ART = require('../../../assets/images/splash-icon.png');
const LINE_ART_RATIO = 1525 / 1537;

const CONTINUE = t('onboarding.continue');
const NOTIFY_TITLE = t('onboarding.notifyAtPrayerTime');

const ROW = { paddingHorizontal: spacing.md } as const;

function chosenPrayers(prayers: Record<NotifiablePrayer, boolean>): NotifiablePrayer[] {
  return NOTIFIABLE_PRAYERS.filter((prayer) => prayers[prayer]);
}

function prayerList(prayers: NotifiablePrayer[]): string {
  return prayers.map((prayer) => PRAYER_LABELS[prayer]).join(t('settings.separator'));
}

const enter = (delay: number) =>
  FadeInDown.duration(250).delay(delay).reduceMotion(ReduceMotion.System);

export function OnboardingFlow() {
  const theme = useTheme();
  const [index, setIndex] = useState(0);
  const oldAppUpgrade = useOldAppUpgrade();
  const upgrader = oldAppUpgrade === true;
  const legacy = useMemo(() => (upgrader ? readLegacyPrefill() : null), [upgrader]);
  const { data: mosques } = useMosques({ enabled: legacy?.mosqueOrgNr != null });

  const location = useSettings((state) => state.location);
  const mosque = useSettings((state) => state.mosque);
  const notificationsEnabled = useSettings((state) => state.notificationsEnabled);
  const trackerEnabled = useSettings((state) => state.prayerTrackerEnabled);
  const completeOnboarding = useSettings((state) => state.completeOnboarding);

  const calculated = location?.mode === 'calculated';
  const steps = useMemo(
    () =>
      STEP_ORDER.filter(
        (step) =>
          (step !== 'mosque' || !calculated) &&
          (step !== 'asr' || mosque == null) &&
          !(upgrader && SKIPPED_FOR_UPGRADERS.includes(step)),
      ),
    [calculated, mosque, upgrader],
  );
  const step = steps[Math.min(index, steps.length - 1)];
  const atReady = step === 'ready';

  useEffect(() => {
    if (!atReady || !legacy) return;
    const settings = useSettings.getState();
    settings.setAsrMethod(legacy.asrMethod);
    const legacyMosque = findLegacyMosque(mosques, legacy.mosqueOrgNr);
    if (legacyMosque) settings.setMosque(legacyMosque);
  }, [atReady, legacy, mosques]);

  const advance = useCallback(() => {
    setIndex((current) => Math.min(current + 1, steps.length - 1));
  }, [steps.length]);

  const finish = useCallback(() => {
    completeOnboarding(appVersion());
    track('onboarding_completed', {
      location: location?.mode ?? 'none',
      mosque: mosque ? 'valgt' : 'ingen',
      notifications: notificationsEnabled ? 'på' : 'av',
      tracker: trackerEnabled ? 'på' : 'av',
      upgrader,
    });
  }, [completeOnboarding, location?.mode, mosque, notificationsEnabled, trackerEnabled, upgrader]);

  const setupSteps: StepId[] = steps.filter((id) => id !== 'welcome' && id !== 'ready');
  const setupPosition = setupSteps.indexOf(step);

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flex: 1, gap: spacing.xl, paddingTop: spacing.xl }}>
        {setupPosition >= 0 && (
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            {setupSteps.map((id, position) => (
              <View
                key={id}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: radius.full,
                  backgroundColor:
                    position <= setupPosition ? theme.colors.primary : theme.colors.surfaceSunken,
                }}
              />
            ))}
          </View>
        )}

        {step === 'welcome' && oldAppUpgrade === true && <NewAppWelcome onNext={advance} />}
        {step === 'welcome' && oldAppUpgrade === false && <WelcomeStep onNext={advance} />}
        {step === 'location' && (
          <LocationStep onNext={advance} presetIso={legacy?.locationIso ?? null} />
        )}
        {step === 'mosque' && <MosqueStep onNext={advance} />}
        {step === 'asr' && <AsrStep onNext={advance} />}
        {step === 'notifications' && <NotificationStep onNext={advance} legacy={legacy} />}
        {step === 'tracker' && <TrackerStep onNext={advance} />}
        {step === 'ready' && <ReadyStep onFinish={finish} upgrader={upgrader} />}
      </View>
    </Screen>
  );
}

function LineArt() {
  const theme = useTheme();
  return (
    <Image
      source={LINE_ART}
      tintColor={theme.colors.primary}
      contentFit="contain"
      accessible={false}
      style={{ height: '78%', maxWidth: 260, aspectRatio: LINE_ART_RATIO }}
    />
  );
}

type StepShellProps = {
  icon: IconName;
  title: string;
  body: string;
  children?: React.ReactNode;
  primaryLabel: string;
  onPrimary: () => void;
  primaryLoading?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
};

function StepShell({
  icon,
  title,
  body,
  children,
  primaryLabel,
  onPrimary,
  primaryLoading = false,
  secondaryLabel,
  onSecondary,
}: StepShellProps) {
  const theme = useTheme();

  return (
    <View style={{ flex: 1, gap: spacing.xl }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.lg }}
        showsVerticalScrollIndicator={false}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: radius.lg,
            backgroundColor: theme.colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name={icon} size={28} color={theme.colors.primary} />
        </View>

        <AppText size="xxl" weight="bold" heading>
          {title}
        </AppText>
        <AppText size="md" tone="textSecondary">
          {body}
        </AppText>

        {children}
      </ScrollView>

      <View style={{ gap: spacing.sm, paddingBottom: spacing.lg }}>
        <Button label={primaryLabel} onPress={onPrimary} fullWidth loading={primaryLoading} />
        {secondaryLabel && onSecondary && (
          <Button label={secondaryLabel} onPress={onSecondary} variant="ghost" fullWidth />
        )}
      </View>
    </View>
  );
}

function StatusLine({ tone, text }: { tone: 'success' | 'textMuted'; text: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Icon
        name={tone === 'success' ? 'check-circle' : 'info'}
        size={18}
        color={tone === 'success' ? theme.colors.success : theme.colors.textMuted}
      />
      <AppText size="sm" tone={tone} style={{ flex: 1 }}>
        {text}
      </AppText>
    </View>
  );
}

function WelcomeStep({ onNext }: { onNext: () => void }) {
  const theme = useTheme();
  const { isStacked } = useFontScale();

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: spacing.lg }}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}>
        <Animated.View
          entering={FadeIn.duration(250).reduceMotion(ReduceMotion.System)}
          style={{ flex: 1, minHeight: isStacked ? 0 : 140, alignItems: 'center', justifyContent: 'center' }}>
          <LineArt />
        </Animated.View>

        <Animated.View entering={enter(80)} style={{ gap: spacing.sm }}>
          <AppText size="lg" weight="semibold" color={theme.colors.primary}>
            {t('onboarding.assalamuAlaikum')}
          </AppText>
          <AppText size="display" weight="bold" heading>
            {t('onboarding.welcomeToBNnetid')}
          </AppText>
          <AppText size="md" tone="textSecondary" style={{ marginTop: spacing.xs }}>
            {t('onboarding.prayerTimesForYour')}
          </AppText>
        </Animated.View>
      </ScrollView>

      <Animated.View
        entering={enter(160)}
        style={{ gap: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.lg }}>
        <Button
          label={t('onboarding.getStarted')}
          onPress={onNext}
          size="lg"
          fullWidth
        />
        <IrnSourceLine />
      </Animated.View>
    </View>
  );
}

async function detectOnboardingLocation(
  locations: ApiLocation[],
  setLocation: (location: SavedLocation) => void,
): Promise<boolean> {
  const coords = await requestCoords(true);
  if (!coords) return false;
  const inNorway = await locationAt(locations, coords.lat, coords.lon);
  if (inNorway) {
    setLocation(inNorway);
    track('location_detected', { iso: inNorway.iso, source: 'onboarding' });
    return true;
  }

  if (isInsideNorwayBounds(coords.lat, coords.lon)) return false;
  const place = await resolvePlace(coords);
  const abroad = calculatedLocation(place.name, coords.lat, coords.lon, place);
  setLocation(abroad);
  track('location_detected', { iso: abroad.iso, source: 'onboarding-abroad' });
  return true;
}

function LocationStep({ onNext, presetIso }: { onNext: () => void; presetIso: string | null }) {
  const { data: locations, isError: locationsFailed, refetch: refetchLocations } = useLocations();
  const unavailable = !locations && locationsFailed;
  const setLocation = useSettings((state) => state.setLocation);
  const presetLocation = findLegacyLocation(locations, presetIso);
  const preset = presetLocation ? toSavedLocation(presetLocation) : null;
  const fallbackName = preset?.name ?? DEFAULT_LOCATION.name;
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const running = useRef(false);
  const openedSettings = useRef(false);

  const detect = useCallback(async () => {
    if (!locations || running.current) return;
    running.current = true;
    setBusy(true);
    setDenied(false);
    try {
      const found = await detectOnboardingLocation(locations, setLocation);
      if (found) onNext();
      else setDenied(true);
    } catch (error) {
      trackError(error, 'onboarding-location');
      setDenied(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [locations, setLocation, onNext]);

  const openSettings = () => {
    openedSettings.current = true;
    Linking.openSettings();
  };

  const continueWithFallback = () => {
    if (preset) setLocation(preset);
    onNext();
  };

  useEffect(() => {
    if (!locations) return;
    let cancelled = false;
    const detectIfGranted = () => {
      Promise.all([Location.getForegroundPermissionsAsync(), Location.hasServicesEnabledAsync()])
        .then(([permission, servicesEnabled]) => {
          if (!cancelled && permission.granted && servicesEnabled) return detect();
        })
        .catch((error) => trackError(error, 'onboarding-location'));
    };
    detectIfGranted();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !openedSettings.current) return;
      openedSettings.current = false;
      detectIfGranted();
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [locations, detect]);

  return (
    <StepShell
      icon="map-pin"
      title={t('onboarding.whereAreYou')}
      body={t('onboarding.toShowTheRight')}
      primaryLabel={
        unavailable
          ? t('common.tryAgain')
          : denied
            ? t('onboarding.openSettings')
            : preset
              ? CONTINUE
              : t('onboarding.findMyLocation')
      }
      onPrimary={
        unavailable
          ? () => void refetchLocations()
          : denied
            ? openSettings
            : preset
              ? continueWithFallback
              : detect
      }
      primaryLoading={busy || (!locations && !locationsFailed)}
      secondaryLabel={
        denied || unavailable
          ? t('onboarding.continueWith', { name: fallbackName })
          : preset
            ? t('onboarding.findMyLocation')
            : undefined
      }
      onSecondary={denied || unavailable ? continueWithFallback : preset ? detect : undefined}>
      {denied && (
        <StatusLine
          tone="textMuted"
          text={t('onboarding.noLocationFoundGive', { name: fallbackName })}
        />
      )}
      {!denied && preset && <StatusLine tone="success" text={preset.name} />}
    </StepShell>
  );
}

function MosqueStep({ onNext }: { onNext: () => void }) {
  const router = useRouter();
  const mosque = useSettings((state) => state.mosque);
  const [mosqueOnArrival] = useState(() => mosque?.orgNr ?? null);
  const chosenOrgNr = mosque?.orgNr ?? null;

  useEffect(() => {
    if (chosenOrgNr != null && chosenOrgNr !== mosqueOnArrival) onNext();
  }, [chosenOrgNr, mosqueOnArrival, onNext]);

  return (
    <StepShell
      icon="mosque"
      title={t('onboarding.chooseYourMosque')}
      body={t('onboarding.chooseYourMosqueAnd')}
      primaryLabel={mosque ? CONTINUE : t('onboarding.chooseMosque')}
      onPrimary={mosque ? onNext : () => router.push('/mosque-picker')}
      secondaryLabel={
        mosque
          ? t('onboarding.changeMosque')
          : t('onboarding.skip')
      }
      onSecondary={mosque ? () => router.push('/mosque-picker') : onNext}>
      {mosque && <StatusLine tone="success" text={mosque.name} />}
      {!mosque && (
        <StatusLine
          tone="textMuted"
          text={t('onboarding.youCanChooseA')}
        />
      )}
    </StepShell>
  );
}

function AsrStep({ onNext }: { onNext: () => void }) {
  const theme = useTheme();
  const asrMethod = useSettings((state) => state.asrMethod);
  const setAsrMethod = useSettings((state) => state.setAsrMethod);
  const current = asrMethod ?? 'irn';

  const choose = () => {
    if (asrMethod == null) setAsrMethod(current);
    track('asr_method_changed', { method: current, source: 'onboarding' });
    onNext();
  };

  return (
    <StepShell
      icon="cloud-sun"
      title={t('onboarding.chooseAsrMethod')}
      body={t('onboarding.theAsrTimeDepends')}
      primaryLabel={CONTINUE}
      onPrimary={choose}>
      <Card padding="sm" rounded="xl">
        {ASR_METHOD_OPTIONS.map((option, index) => (
          <View key={option.value}>
            {index > 0 && <Divider />}
            <ListRow
              title={option.label}
              subtitle={option.description}
              trailing={
                option.value === current ? (
                  <Icon name="check" size={22} color={theme.colors.primary} />
                ) : undefined
              }
              onPress={() => setAsrMethod(option.value)}
              style={{ paddingHorizontal: spacing.md }}
            />
          </View>
        ))}
      </Card>
    </StepShell>
  );
}

function NotificationStep({ onNext, legacy }: { onNext: () => void; legacy: LegacyPrefill | null }) {
  const theme = useTheme();
  const notificationsEnabled = useSettings((state) => state.notificationsEnabled);
  const notificationPrayers = useSettings((state) => state.notificationPrayers);
  const setNotificationsEnabled = useSettings((state) => state.setNotificationsEnabled);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [exactAlarmsAllowed, setExactAlarmsAllowed] = useState(canScheduleExactAlarms);
  const [batteryExempt, setBatteryExempt] = useState(isIgnoringBatteryOptimizations);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setExactAlarmsAllowed(canScheduleExactAlarms());
      setBatteryExempt(isIgnoringBatteryOptimizations());
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!legacy) return;
    const settings = useSettings.getState();
    if (legacy.notificationPrayers) settings.setNotificationPrayers(legacy.notificationPrayers);
    if (legacy.notificationSound) settings.setNotificationSound(legacy.notificationSound);
    settings.setNotificationPrayerSounds(legacy.notificationPrayerSounds);
    if (!legacy.notificationsEnabled) return;
    let cancelled = false;
    hasNotificationPermission()
      .then((granted) => {
        if (!cancelled && granted) settings.setNotificationsEnabled(true);
      })
      .catch((error) => trackError(error, 'onboarding-notifications'));
    return () => {
      cancelled = true;
    };
  }, [legacy]);

  const chosen = chosenPrayers(notificationPrayers);
  const enabledText =
    chosen.length === NOTIFIABLE_PRAYERS.length
      ? t('onboarding.notificationsAreOnFor')
      : t('onboarding.notificationsAreOnForPrayers', { prayers: prayerList(chosen) });

  const openExactAlarmSettings = () => {
    if (!openSystemSettings('exactAlarm')) Linking.openSettings().catch(() => {});
  };

  const enable = async () => {
    setBusy(true);
    try {
      const granted = await requestNotificationPermission();
      setNotificationsEnabled(granted);
      setDenied(!granted);
      track('notifications_toggled', { enabled: granted, source: 'onboarding' });
      const exactAlarms = canScheduleExactAlarms();
      setExactAlarmsAllowed(exactAlarms);
      if (granted && exactAlarms !== false && batteryExempt !== false) onNext();
    } finally {
      setBusy(false);
    }
  };

  if (!notificationsSupported) {
    return (
      <StepShell
        icon="bell-simple"
        title={NOTIFY_TITLE}
        body={t('onboarding.notificationsRequireAnInstalled')}
        primaryLabel={CONTINUE}
        onPrimary={onNext}
      />
    );
  }

  return (
    <StepShell
      icon="bell-simple"
      title={NOTIFY_TITLE}
      body={t('onboarding.getANotificationWhen')}
      primaryLabel={
        notificationsEnabled
          ? CONTINUE
          : t('onboarding.turnOnNotifications')
      }
      onPrimary={notificationsEnabled ? onNext : enable}
      primaryLoading={busy}
      secondaryLabel={
        notificationsEnabled ? undefined : t('onboarding.notNow')
      }
      onSecondary={notificationsEnabled ? undefined : onNext}>
      {notificationsEnabled && <StatusLine tone="success" text={enabledText} />}
      {notificationsEnabled && exactAlarmsAllowed === false && (
        <Card padding="sm" rounded="xl">
          <ListRow
            title={t('notifications.notificationIssueLabels.exactAlarm')}
            subtitle={t('onboarding.adhanCanBeLate')}
            leading={<Icon name="warning-circle" size={22} color={theme.colors.notice} />}
            trailing={
              <Button
                label={t('settings.fix')}
                size="sm"
                variant="secondary"
                onPress={openExactAlarmSettings}
              />
            }
            style={ROW}
          />
        </Card>
      )}
      {notificationsEnabled && batteryExempt === false && (
        <Card padding="sm" rounded="xl">
          <ListRow
            title={t('notifications.notificationIssueLabels.battery')}
            subtitle={t('onboarding.adhanCanBeLate')}
            leading={<Icon name="warning-circle" size={22} color={theme.colors.notice} />}
            trailing={
              <Button
                label={t('settings.turnOff')}
                size="sm"
                variant="secondary"
                onPress={() => {
                  track('onboarding_battery_fix_tapped');
                  if (!openSystemSettings('battery')) Linking.openSettings().catch(() => {});
                }}
              />
            }
            style={ROW}
          />
        </Card>
      )}
      {!notificationsEnabled && denied && (
        <StatusLine
          tone="textMuted"
          text={t('onboarding.yourPhoneDeclinedNotifications')}
        />
      )}
    </StepShell>
  );
}

function TrackerStep({ onNext }: { onNext: () => void }) {
  const trackerEnabled = useSettings((state) => state.prayerTrackerEnabled);
  const setTrackerEnabled = useSettings((state) => state.setPrayerTrackerEnabled);

  const body =
    Platform.OS === 'ios'
      ? t('onboarding.markThePrayersYou')
      : t('onboarding.markThePrayersYou2');

  const enable = () => {
    setTrackerEnabled(true);
    track('prayer_tracker_toggled', { enabled: true, source: 'onboarding' });
    onNext();
  };

  return (
    <StepShell
      icon="prayer-tracker"
      title={t('onboarding.keepTrackOfYour')}
      body={body}
      primaryLabel={
        trackerEnabled
          ? CONTINUE
          : t('onboarding.turnOnPrayerTracking')
      }
      onPrimary={trackerEnabled ? onNext : enable}
      secondaryLabel={
        trackerEnabled ? undefined : t('onboarding.noThanks')
      }
      onSecondary={trackerEnabled ? undefined : onNext}>
      {trackerEnabled && (
        <StatusLine
          tone="success"
          text={t('onboarding.prayerTrackingIsOn')}
        />
      )}
    </StepShell>
  );
}

function AdhanStatus() {
  const theme = useTheme();
  const enabled = useSettings((state) => state.notificationsEnabled);
  const notificationPrayers = useSettings((state) => state.notificationPrayers);
  const chosen = chosenPrayers(notificationPrayers);
  const prayers =
    chosen.length === NOTIFIABLE_PRAYERS.length ? t('settings.allPrayers') : prayerList(chosen);

  return (
    <Card padding="sm" rounded="xl">
      <ListRow
        title={enabled ? t('onboarding.adhanOn') : t('onboarding.adhanOff')}
        subtitle={enabled && prayers ? prayers : undefined}
        leading={
          <Icon
            name={enabled ? 'bell-simple-ringing' : 'bell-simple-slash'}
            size={22}
            color={enabled ? theme.colors.primary : theme.colors.textMuted}
          />
        }
        style={ROW}
      />
    </Card>
  );
}

function ReadyStep({ onFinish, upgrader }: { onFinish: () => void; upgrader: boolean }) {
  const theme = useTheme();
  const { isStacked } = useFontScale();
  const clock = useClock();
  const now = useNow(30_000);
  const location = useActiveLocation();
  const mosque = useActiveMosque();
  const { nextPrayer } = usePrayerDay(now);
  const current = nextPrayer?.current;
  const shown = current ?? nextPrayer?.next;
  const countdownTarget = current ? (current.end?.date ?? nextPrayer?.next.date) : shown?.date;
  const countdownLabel = current ? (current.end?.label ?? nextPrayer?.next.label) : null;
  const remaining = countdownTarget ? formatDurationShort(countdownTarget.getTime() - now.getTime()) : '';

  const body = mosque
    ? t('onboarding.prayerTimesForAre', { name: location.name, name2: mosque.name })
    : t('onboarding.prayerTimesForAre2', { name: location.name });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: spacing.lg }}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}>
        <View
          style={{
            flexGrow: 1,
            flexBasis: shown ? 'auto' : 0,
            minHeight: isStacked ? 0 : 180,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {shown ? (
            <Animated.View
              entering={FadeIn.duration(250).reduceMotion(ReduceMotion.System)}
              accessible
              accessibilityLabel={
                current
                  ? t('onboarding.currentPrayerIsFrom', { label: shown.label, time: clock(shown.time) })
                  : t('onboarding.nextPrayerIsAt', { label: shown.label, time: clock(shown.time) })
              }
              style={{ alignItems: 'center', gap: spacing.xs }}>
              <View
                style={{
                  width: 88,
                  height: 88,
                  borderRadius: radius.full,
                  backgroundColor: theme.colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: spacing.md,
                }}>
                <PrayerIcon name={shown.name} size={40} color={theme.colors.primary} />
              </View>
              <AppText size="sm" weight="medium" tone="textSecondary">
                {current
                  ? t('onboarding.currentPrayer')
                  : nextPrayer?.isTomorrow
                    ? t('onboarding.firstPrayerTomorrow')
                    : t('onboarding.nextPrayer')}
              </AppText>
              <AppText size="display" weight="bold" heading>
                {shown.label}
              </AppText>
              <AppText size="lg" tone="textSecondary" tabular>
                {countdownLabel
                  ? t('onboarding.in', { time: clock(shown.time), countdownLabel, remaining })
                  : t('onboarding.in2', { time: clock(shown.time), remaining })}
              </AppText>
            </Animated.View>
          ) : (
            <LineArt />
          )}
        </View>

        <Animated.View entering={enter(80)} style={{ gap: spacing.sm }}>
          <AppText size="display" weight="bold" heading>
            {t('onboarding.readyToGo')}
          </AppText>
          <PostHogMaskView>
            <AppText size="md" tone="textSecondary">
              {body}
            </AppText>
          </PostHogMaskView>
          {upgrader && <AdhanStatus />}
          <AppText size="md" weight="medium" color={theme.colors.primary} style={{ marginTop: spacing.xs }}>
            {t('onboarding.mayAllahAcceptYour')}
          </AppText>
        </Animated.View>
      </ScrollView>

      <Animated.View
        entering={enter(160)}
        style={{ gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.lg }}>
        <Button
          label={t('onboarding.openBNnetid')}
          onPress={onFinish}
          size="lg"
          fullWidth
        />
        <AppText size="sm" tone="textSecondary" align="center">
          {t('onboarding.youCanChangeEverything')}
        </AppText>
      </Animated.View>
    </View>
  );
}
