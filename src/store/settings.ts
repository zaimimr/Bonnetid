import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_CALCULATION_METHOD, type CalculationMethodKey } from '@/lib/calculationMethods';
import type { ClockPreference } from '@/lib/clock';
import type { NotificationSoundKey } from '@/lib/notificationSounds';
import type { BellMode, PrayerSoundChoice } from '@/lib/prayerBell';
import type { PrayerName } from '@/lib/prayerSchedule';
import type { ArabicFontKey, ArabicSizeKey } from '@/theme/tokens';
import { addActiveDay, localDayKey } from '@/lib/reviewTrigger';
import { asrMethodForMadhhab, type Madhhab } from '@/lib/madhhab';
import { migrateSettings } from './settingsMigration';
import {
  DEFAULT_HOME_LAYOUT,
  DEFAULT_SHORTCUTS,
  DEFAULT_TAB_SLOTS,
  normalizeHomeLayout,
  normalizeSlots,
  MAX_SHORTCUTS,
  MAX_TAB_SLOTS,
  PREVIOUS_DEFAULT_SHORTCUTS,
  PREVIOUS_DEFAULT_TAB_SLOTS,
  upgradeDefault,
  type FeatureId,
  type HomeBlock,
} from '@/lib/customization';
import { useFeature } from '@/hooks/useFeature';

export type LocationMode = 'norway' | 'calculated';

export const CALCULATED_LOCATION_ISO = 'LOCAL';

export type CalendarPrimary = 'gregorian' | 'hijri';

export type SavedLocation = {
  iso: string;
  name: string;
  lat: number;
  lon: number;
  mode: LocationMode;
  countryCode?: string | null;
  country?: string | null;
};

export type PlaceCountry = {
  countryCode: string | null;
  country: string | null;
};

export type SavedMosque = {
  orgNr: string;
  name: string;
};

export type AsrMethodPreference = 'irn' | 'shadow_1x' | 'shadow_2x' | 'wusta';
type ThemePreference = 'system' | 'light' | 'dark';

export type NotifiablePrayer = Exclude<PrayerName, 'fajr_endtime'>;

export const NOTIFIABLE_PRAYERS: NotifiablePrayer[] = ['fajr', 'duhr', 'asr', 'maghrib', 'isha'];

export type PrayerSoundChoices = Partial<Record<NotifiablePrayer, PrayerSoundChoice>>;

export type VoluntaryFastKind = 'ashura' | 'whiteDays' | 'mondayThursday';

export const VOLUNTARY_FAST_KINDS: VoluntaryFastKind[] = [
  'ashura',
  'whiteDays',
  'mondayThursday',
];

const NO_VOLUNTARY_FASTS: Record<VoluntaryFastKind, boolean> = {
  ashura: false,
  whiteDays: false,
  mondayThursday: false,
};

const ALL_PRAYERS_ENABLED: Record<NotifiablePrayer, boolean> = {
  fajr: true,
  duhr: true,
  asr: true,
  maghrib: true,
  isha: true,
};

type SettingsState = {
  location: SavedLocation | null;
  homeLocation: SavedLocation | null;
  calculationMethod: CalculationMethodKey | null;
  mosque: SavedMosque | null;
  asrMethod: AsrMethodPreference | null;
  madhhab: Madhhab | null;
  themePreference: ThemePreference;
  clockFormat: ClockPreference;
  notificationsEnabled: boolean;
  notificationSound: NotificationSoundKey;
  notificationPrayers: Record<NotifiablePrayer, boolean>;
  notificationPrayerSounds: PrayerSoundChoices;
  endReminderEnabled: boolean;
  prayerTrackerEnabled: boolean;
  exemptSince: string | null;
  liveActivityEnabled: boolean;
  widgetShowJamat: boolean;
  ramadanRemindersEnabled: boolean;
  dhulHijjahRemindersEnabled: boolean;
  voluntaryFasts: Record<VoluntaryFastKind, boolean>;
  specialDayRemindersEnabled: boolean;
  launchCount: number;
  activeDays: string[];
  reviewRequestedAt: number | null;
  reviewRequestedVersion: string | null;
  upgradeDetectedAt: number | null;
  markUpgradeDetected: () => void;
  analyticsEnabled: boolean;
  setAnalyticsEnabled: (enabled: boolean) => void;
  lastSeenWhatsNew: string | null;
  watchPromptSeen: boolean;
  markWatchPromptSeen: () => void;
  lastSessionVersion: string | null;
  setLastSessionVersion: (version: string) => void;
  adhanOfferSeen: boolean;
  markAdhanOfferSeen: () => void;
  soundPickerUsed: boolean;
  markSoundPickerUsed: () => void;
  setLastSeenWhatsNew: (version: string) => void;
  seenSurveys: string[];
  markSurveySeen: (id: string) => void;
  seenTips: string[];
  lastTipAt: number | null;
  markTipSeen: (id: string, at: number) => void;
  supportTicketId: string | null;
  supportSessionId: string | null;
  setSupportTicket: (ticketId: string | null, sessionId: string | null) => void;
  handoffSent: boolean;
  markHandoffSent: () => void;
  onboardingDone: boolean;
  calendarPrimary: CalendarPrimary;
  setCalendarPrimary: (calendarPrimary: CalendarPrimary) => void;
  duaShowTransliteration: boolean;
  setDuaShowTransliteration: (duaShowTransliteration: boolean) => void;
  duaShowMeaning: boolean;
  setDuaShowMeaning: (duaShowMeaning: boolean) => void;
  duaArabicFont: ArabicFontKey;
  setDuaArabicFont: (duaArabicFont: ArabicFontKey) => void;
  duaArabicSize: ArabicSizeKey;
  setDuaArabicSize: (duaArabicSize: ArabicSizeKey) => void;
  readAnnouncements: Record<string, string>;
  markAnnouncementRead: (orgNr: string, announcement: string) => void;
  dismissedEidLeave: string[];
  dismissEidLeave: (eidIso: string) => void;
  tabSlots: FeatureId[];
  setTabSlots: (tabSlots: FeatureId[]) => void;
  homeLayout: HomeBlock[];
  setHomeLayout: (homeLayout: HomeBlock[]) => void;
  shortcuts: FeatureId[];
  setShortcuts: (shortcuts: FeatureId[]) => void;
  completeOnboarding: (version: string) => void;
  registerLaunch: () => void;
  markReviewRequested: (version: string) => void;
  setLocation: (location: SavedLocation) => void;
  setCalculationMethod: (method: CalculationMethodKey | null) => void;
  setMosque: (mosque: SavedMosque | null) => void;
  setAsrMethod: (method: AsrMethodPreference) => void;
  setMadhhab: (madhhab: Madhhab | null) => void;
  setThemePreference: (preference: ThemePreference) => void;
  setClockFormat: (format: ClockPreference) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setNotificationSound: (sound: NotificationSoundKey) => void;
  toggleNotificationPrayer: (prayer: NotifiablePrayer) => void;
  setNotificationPrayers: (notificationPrayers: Record<NotifiablePrayer, boolean>) => void;
  setNotificationPrayerSounds: (notificationPrayerSounds: PrayerSoundChoices) => void;
  setPrayerBell: (prayer: NotifiablePrayer, mode: BellMode) => void;
  setEndReminderEnabled: (enabled: boolean) => void;
  setPrayerTrackerEnabled: (enabled: boolean) => void;
  setExemptSince: (isoDate: string | null) => void;
  setLiveActivityEnabled: (enabled: boolean) => void;
  setWidgetShowJamat: (enabled: boolean) => void;
  setRamadanRemindersEnabled: (enabled: boolean) => void;
  setDhulHijjahRemindersEnabled: (enabled: boolean) => void;
  toggleVoluntaryFast: (kind: VoluntaryFastKind) => void;
  setSpecialDayRemindersEnabled: (enabled: boolean) => void;
};

export const DEFAULT_LOCATION: SavedLocation = {
  iso: 'NO0301',
  name: 'Oslo',
  lat: 59.9139,
  lon: 10.7522,
  mode: 'norway',
};

export function calculatedLocation(
  name: string,
  lat: number,
  lon: number,
  place: PlaceCountry = { countryCode: null, country: null },
): SavedLocation {
  return {
    iso: CALCULATED_LOCATION_ISO,
    name,
    lat,
    lon,
    mode: 'calculated',
    countryCode: place.countryCode,
    country: place.country,
  };
}

function countryChanged(previous: SavedLocation | null, next: SavedLocation): boolean {
  if (next.mode !== 'calculated') return false;
  return (previous?.countryCode ?? null) !== (next.countryCode ?? null);
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      location: null,
      homeLocation: null,
      calculationMethod: null,
      mosque: null,
      asrMethod: null,
      madhhab: null,
      themePreference: 'system',
      clockFormat: 'auto',
      notificationsEnabled: false,
      notificationSound: 'default',
      notificationPrayers: ALL_PRAYERS_ENABLED,
      notificationPrayerSounds: {},
      endReminderEnabled: true,
      prayerTrackerEnabled: false,
      exemptSince: null,
      liveActivityEnabled: true,
      widgetShowJamat: true,
      ramadanRemindersEnabled: true,
      dhulHijjahRemindersEnabled: true,
      voluntaryFasts: NO_VOLUNTARY_FASTS,
      specialDayRemindersEnabled: false,
      launchCount: 0,
      activeDays: [],
      reviewRequestedAt: null,
      reviewRequestedVersion: null,
      upgradeDetectedAt: null,
      markUpgradeDetected: () =>
        set((state) => (state.upgradeDetectedAt == null ? { upgradeDetectedAt: Date.now() } : {})),
      analyticsEnabled: true,
      setAnalyticsEnabled: (analyticsEnabled) => set({ analyticsEnabled }),
      lastSeenWhatsNew: null,
      watchPromptSeen: false,
      markWatchPromptSeen: () => set({ watchPromptSeen: true }),
      lastSessionVersion: null,
      setLastSessionVersion: (lastSessionVersion) => set({ lastSessionVersion }),
      adhanOfferSeen: false,
      markAdhanOfferSeen: () => set({ adhanOfferSeen: true }),
      soundPickerUsed: false,
      markSoundPickerUsed: () => set({ soundPickerUsed: true }),
      setLastSeenWhatsNew: (lastSeenWhatsNew) => set({ lastSeenWhatsNew }),
      seenSurveys: [],
      markSurveySeen: (id) =>
        set((state) => ({
          seenSurveys: state.seenSurveys.includes(id) ? state.seenSurveys : [...state.seenSurveys, id],
        })),
      seenTips: [],
      lastTipAt: null,
      markTipSeen: (id, at) =>
        set((state) => ({ seenTips: [...state.seenTips, id], lastTipAt: at })),
      supportTicketId: null,
      supportSessionId: null,
      setSupportTicket: (supportTicketId, supportSessionId) =>
        set({ supportTicketId, supportSessionId }),
      handoffSent: false,
      markHandoffSent: () => set({ handoffSent: true }),
      onboardingDone: false,
      calendarPrimary: 'gregorian',
      setCalendarPrimary: (calendarPrimary) => set({ calendarPrimary }),
      duaShowTransliteration: true,
      setDuaShowTransliteration: (duaShowTransliteration) => set({ duaShowTransliteration }),
      duaShowMeaning: true,
      setDuaShowMeaning: (duaShowMeaning) => set({ duaShowMeaning }),
      duaArabicFont: 'amiri',
      setDuaArabicFont: (duaArabicFont) => set({ duaArabicFont }),
      duaArabicSize: 'medium',
      setDuaArabicSize: (duaArabicSize) => set({ duaArabicSize }),
      readAnnouncements: {},
      markAnnouncementRead: (orgNr, announcement) =>
        set((state) => ({
          readAnnouncements: { ...state.readAnnouncements, [orgNr]: announcement },
        })),
      dismissedEidLeave: [],
      dismissEidLeave: (eidIso) =>
        set((state) => ({ dismissedEidLeave: [...state.dismissedEidLeave, eidIso] })),
      tabSlots: DEFAULT_TAB_SLOTS,
      setTabSlots: (tabSlots) => set({ tabSlots }),
      homeLayout: DEFAULT_HOME_LAYOUT,
      setHomeLayout: (homeLayout) => set({ homeLayout }),
      shortcuts: DEFAULT_SHORTCUTS,
      setShortcuts: (shortcuts) => set({ shortcuts }),
      completeOnboarding: (version) => set({ onboardingDone: true, lastSeenWhatsNew: version }),
      registerLaunch: () =>
        set((state) => ({
          launchCount: state.launchCount + 1,
          activeDays: addActiveDay(state.activeDays, localDayKey(new Date())),
        })),
      markReviewRequested: (version) =>
        set({ reviewRequestedAt: Date.now(), reviewRequestedVersion: version }),
      setLocation: (location) =>
        set((state) => {
          const home = location.mode === 'norway' ? location : state.homeLocation;
          const unchanged = state.location?.iso === location.iso;
          const calculationMethod = countryChanged(state.location, location)
            ? null
            : state.calculationMethod;
          return unchanged
            ? { location, homeLocation: home, calculationMethod }
            : { location, homeLocation: home, asrMethod: null, calculationMethod };
        }),
      setCalculationMethod: (calculationMethod) => set({ calculationMethod }),
      setMosque: (mosque) => set({ mosque }),
      setAsrMethod: (asrMethod) => set({ asrMethod }),
      setMadhhab: (madhhab) =>
        set({ madhhab, asrMethod: madhhab ? asrMethodForMadhhab(madhhab) : 'irn' }),
      setThemePreference: (themePreference) => set({ themePreference }),
      setClockFormat: (clockFormat) => set({ clockFormat }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      setNotificationSound: (notificationSound) =>
        set({ notificationSound, notificationPrayerSounds: {} }),
      setNotificationPrayers: (notificationPrayers) => set({ notificationPrayers }),
      setNotificationPrayerSounds: (notificationPrayerSounds) => set({ notificationPrayerSounds }),
      setPrayerBell: (prayer, mode) =>
        set((state) => ({
          notificationPrayers: { ...state.notificationPrayers, [prayer]: mode !== 'silent' },
          notificationPrayerSounds:
            mode === 'silent'
              ? state.notificationPrayerSounds
              : { ...state.notificationPrayerSounds, [prayer]: mode },
        })),
      setEndReminderEnabled: (endReminderEnabled) => set({ endReminderEnabled }),
      setPrayerTrackerEnabled: (prayerTrackerEnabled) => set({ prayerTrackerEnabled }),
      setExemptSince: (exemptSince) => set({ exemptSince }),
      setLiveActivityEnabled: (liveActivityEnabled) => set({ liveActivityEnabled }),
      setWidgetShowJamat: (widgetShowJamat) => set({ widgetShowJamat }),
      setRamadanRemindersEnabled: (ramadanRemindersEnabled) => set({ ramadanRemindersEnabled }),
      setDhulHijjahRemindersEnabled: (dhulHijjahRemindersEnabled) =>
        set({ dhulHijjahRemindersEnabled }),
      toggleVoluntaryFast: (kind) =>
        set((state) => ({
          voluntaryFasts: {
            ...state.voluntaryFasts,
            [kind]: !state.voluntaryFasts[kind],
          },
        })),
      setSpecialDayRemindersEnabled: (specialDayRemindersEnabled) =>
        set({ specialDayRemindersEnabled }),
      toggleNotificationPrayer: (prayer) =>
        set((state) => ({
          notificationPrayers: {
            ...state.notificationPrayers,
            [prayer]: !state.notificationPrayers[prayer],
          },
        })),
    }),
    {
      name: 'bonnetid-settings',
      storage: createJSONStorage(() => AsyncStorage),
      version: 11,
      migrate: (persisted, version) => {
        const state = persisted as Partial<SettingsState> | undefined;
        if (!state) return persisted as SettingsState;
        state.onboardingDone = state.onboardingDone ?? true;
        if (state.location && typeof (state.location as { iso?: unknown }).iso !== 'string') {
          state.location = null;
        }
        state.voluntaryFasts = { ...NO_VOLUNTARY_FASTS, ...(state.voluntaryFasts ?? {}) };
        state.location = withMode(state.location);
        state.homeLocation = withMode(state.homeLocation);
        if (!state.homeLocation && state.location?.mode === 'norway') {
          state.homeLocation = state.location;
        }
        if (state.calculationMethod === DEFAULT_CALCULATION_METHOD) {
          state.calculationMethod = null;
        }
        state.tabSlots = normalizeSlots(state.tabSlots, MAX_TAB_SLOTS, DEFAULT_TAB_SLOTS);
        state.shortcuts = normalizeSlots(state.shortcuts, MAX_SHORTCUTS, DEFAULT_SHORTCUTS);
        if (version < 9) {
          state.widgetShowJamat = true;
        }
        if (version < 8) {
          state.tabSlots = PREVIOUS_DEFAULT_TAB_SLOTS.reduce(
            (slots, previous) => upgradeDefault(slots, previous, DEFAULT_TAB_SLOTS),
            state.tabSlots,
          );
        }
        if (version < 7) {
          state.shortcuts = upgradeDefault(state.shortcuts, PREVIOUS_DEFAULT_SHORTCUTS, DEFAULT_SHORTCUTS);
        }
        state.homeLayout = Array.isArray(state.homeLayout)
          ? normalizeHomeLayout(state.homeLayout)
          : DEFAULT_HOME_LAYOUT.map((block) =>
              block.id === 'shortcuts' ? { ...block, visible: false } : block,
            );
        return migrateSettings(
          state as Record<string, unknown>,
          '1.8.0',
        ) as unknown as SettingsState;
      },
    },
  ),
);

function withMode(location: SavedLocation | null | undefined): SavedLocation | null {
  if (!location) return null;
  if (location.mode === 'norway' || location.mode === 'calculated') return location;
  return { ...location, mode: 'norway' };
}

export function useActiveLocation(): SavedLocation {
  return useSettings((state) => state.location) ?? DEFAULT_LOCATION;
}

export function useLocationMode(): LocationMode {
  return useSettings((state) => state.location)?.mode ?? DEFAULT_LOCATION.mode;
}

export function useIsCalculatedMode(): boolean {
  return useLocationMode() === 'calculated';
}

export function useUnreadAnnouncement(
  orgNr: string | null | undefined,
  announcement: string | null | undefined,
): string | null {
  const read = useSettings((state) => (orgNr ? state.readAnnouncements[orgNr] : undefined));
  return announcement && read !== announcement ? announcement : null;
}

export function useActiveMosque(): SavedMosque | null {
  const mosque = useSettings((state) => state.mosque);
  const calculated = useIsCalculatedMode();
  return calculated ? null : mosque;
}

export function useHomeLocation(): SavedLocation | null {
  return useSettings((state) => state.homeLocation);
}

export function usePrayerTrackerEnabled(): boolean {
  const enabled = useSettings((state) => state.prayerTrackerEnabled);
  const allowed = useFeature('prayer-tracker');
  return enabled && allowed;
}

export function useExemptSince(): string | null {
  const since = useSettings((state) => state.exemptSince);
  const tracker = usePrayerTrackerEnabled();
  return tracker ? since : null;
}

export function useExemptMode(): boolean {
  return useExemptSince() !== null;
}

export function useHasChosenLocation(): boolean {
  return useSettings((state) => state.location) != null;
}

export function useOnboardingDone(): boolean {
  return useSettings((state) => state.onboardingDone);
}

export function useSettingsHydrated(): boolean {
  return useSyncExternalStore(
    (listener) => useSettings.persist.onFinishHydration(listener),
    () => useSettings.persist.hasHydrated(),
  );
}
