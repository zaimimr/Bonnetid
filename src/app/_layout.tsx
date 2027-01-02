import { AmiriQuran_400Regular } from '@expo-google-fonts/amiri-quran';
import { NotoNaskhArabic_400Regular } from '@expo-google-fonts/noto-naskh-arabic/400Regular';
import { ScheherazadeNew_400Regular } from '@expo-google-fonts/scheherazade-new/400Regular';
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { TRACKER_TITLE } from '@/components/settings/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultShouldDehydrateQuery, QueryCache, QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { PostHogProvider } from 'posthog-react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeProvider, useTheme } from '@/theme';
import { configureNotificationHandler } from '@/lib/notifications';
import { useJamatFreshness } from '@/hooks/useJamatFreshness';
import { useServiceStatus } from '@/store/serviceStatus';
import { posthog, trackError } from '@/lib/telemetry';
import { useScreenTracking } from '@/hooks/useScreenTracking';
import { useAnalyticsContext } from '@/hooks/useAnalyticsContext';
import { useLegacyAdhanHandover } from '@/hooks/useLegacyAdhanHandover';
import { useNotificationScheduler } from '@/hooks/useNotificationScheduler';
import { useNotificationResponses } from '@/hooks/useNotificationResponses';
import { useAutoLocation } from '@/hooks/useAutoLocation';
import { useTravelMode } from '@/hooks/useTravelMode';
import { useFastingReminders } from '@/hooks/useFastingReminders';
import { useClockChangeReminder } from '@/hooks/useClockChangeReminder';
import { useNotificationOpenFlag } from '@/hooks/useNotificationOpenFlag';
import { useSupportReplies } from '@/hooks/useSupportReplies';
import { FarewellHost } from '@/components/handoff/FarewellHost';
import { WhatsNewHost } from '@/components/whatsNew/WhatsNewHost';
import { SurveyHost } from '@/components/survey/SurveyHost';
import { WatchAppHost } from '@/components/watch/WatchAppHost';
import { AdhanOfferHost } from '@/components/notifications/AdhanOfferHost';
import { useWidgetSync } from '@/hooks/useWidgetSync';
import { useSavedMosqueName } from '@/hooks/useSavedMosqueName';
import { useNow } from '@/hooks/useNow';
import { useExemptSync } from '@/hooks/useExemptSync';
import { usePrayerLogSync } from '@/hooks/usePrayerLogSync';
import { useSession } from '@/store/session';
import { useSettings, useSettingsHydrated } from '@/store/settings';
import { language, t } from '@/lib/i18n';
import { isOfflineError } from '@/lib/networkError';

const DAY = 24 * 60 * 60 * 1000;
const BACK = t('navigation.back');

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.meta?.silent) return;
      if (query.queryKey[0] === 'mosque-khutbah') return;
      if (query.meta?.quietErrors === true) return;
      if (isOfflineError(error)) return;
      trackError(error, 'react-query', { queryKey: JSON.stringify(query.queryKey) });
    },
  }),
  defaultOptions: {
    queries: {
      retry: (failureCount) => failureCount < 1 && !useServiceStatus.getState().down,
      retryDelay: () => 1000 + Math.random() * 3000,
      refetchOnWindowFocus: false,
      gcTime: 30 * DAY,
    },
  },
});

const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'bonnetid-query-cache',
  throttleTime: 2000,
});

const persistOptions = {
  persister,
  maxAge: 60 * DAY,
  buster: `v9-${language()}`,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Parameters<typeof defaultShouldDehydrateQuery>[0]) =>
      defaultShouldDehydrateQuery(query) && !String(query.queryKey[0]).startsWith('support-'),
  },
};

configureNotificationHandler();
void SplashScreen.preventAutoHideAsync();

const isAndroid = Platform.OS === 'android';

function RootNavigator() {
  const theme = useTheme();
  const now = useNow(60_000);
  const hydrated = useSettingsHydrated();
  useAutoLocation();
  useTravelMode();
  useNotificationScheduler();
  useLegacyAdhanHandover();
  useNotificationResponses();
  useFastingReminders(now);
  useClockChangeReminder(now);
  useNotificationOpenFlag();
  useSupportReplies();
  const registerLaunch = useSettings((state) => state.registerLaunch);
  useEffect(() => {
    if (hydrated) registerLaunch();
  }, [hydrated, registerLaunch]);
  useScreenTracking();
  useAnalyticsContext();
  useWidgetSync(now);
  useSavedMosqueName();
  useJamatFreshness(now);
  usePrayerLogSync(now);
  useExemptSync(now);

  const [fontsLoaded, fontError] = useFonts({
    AmiriQuran_400Regular,
    NotoNaskhArabic_400Regular,
    ScheherazadeNew_400Regular,
  });

  useEffect(() => {
    if (!hydrated || (!fontsLoaded && !fontError)) return;
    SplashScreen.hideAsync()
      .catch(() => {})
      .finally(() => useSession.getState().setSplashHidden());
  }, [hydrated, fontsLoaded, fontError]);

  const baseNavigationTheme = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseNavigationTheme,
    colors: {
      ...baseNavigationTheme.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.textPrimary,
      border: theme.colors.border,
    },
  };

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          headerStyle: {
            backgroundColor: isAndroid ? theme.colors.background : theme.colors.surface,
          },
          headerShadowVisible: !isAndroid,
          headerTitleStyle: { color: theme.colors.textPrimary },
          headerTintColor: theme.colors.primary,
          headerBackButtonDisplayMode: 'minimal',
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="mosques"
          options={{
            headerShown: true,
            title: t('navigation.mosques'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="place-picker"
          options={{
            headerShown: true,
            title: t('navigation.chooseLocation'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="tracker"
          options={{
            headerShown: true,
            title: t('navigation.prayerTracker'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="fasting"
          options={{
            headerShown: true,
            title: t('tracker.fasting'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="settings"
          options={{
            headerShown: true,
            title: t('navigation.settings'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="settings-notifications"
          options={{
            headerShown: true,
            title: t('navigation.notifications'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="settings-tracker"
          options={{
            headerShown: true,
            title: TRACKER_TITLE,
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="settings-appearance"
          options={{
            headerShown: true,
            title: t('navigation.appearance'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="scanner"
          options={{
            headerShown: true,
            title: t('halal.title'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="scan/[barcode]"
          options={{
            headerShown: true,
            title: t('halal.title'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="scan-history"
          options={{
            headerShown: true,
            title: t('halal.history'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="tasbih"
          options={{
            headerShown: true,
            title: t('navigation.tasbih'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="tasbih-count"
          options={{
            headerShown: true,
            title: t('navigation.tasbih'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="tasbih-stats"
          options={{
            headerShown: true,
            title: t('tasbih.stats'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="tasbih-series"
          options={{
            headerShown: true,
            title: t('tasbih.newSeries'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="duas/index"
          options={{
            headerShown: true,
            title: t('navigation.duaAndDhikr'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="duas/[id]"
          options={{
            headerShown: true,
            title: t('navigation.dua'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="irn"
          options={{
            headerShown: true,
            title: t('navigation.islamicCouncilOfNorway'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="notification-sound"
          options={{
            headerShown: true,
            title: t('navigation.notificationSound'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="notification-prayers"
          options={{
            headerShown: true,
            title: t('navigation.prayerNotifications'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="notification-check"
          options={{
            headerShown: true,
            title: t('navigation.notificationCheck'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="fasting-reminders"
          options={{
            headerShown: true,
            title: t('navigation.fastingAndSpecialDays'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="calculation-method"
          options={{
            headerShown: true,
            title: t('navigation.calculationMethod'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="madhhab"
          options={{
            headerShown: true,
            title: t('settings.madhhab'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="asr-method"
          options={{
            headerShown: true,
            title: t('navigation.asrMethod'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="dua-settings"
          options={{
            headerShown: true,
            title: t('navigation.duaSettings'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="mosque-picker"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('navigation.chooseMosque'),
          }}
        />
        <Stack.Screen
          name="day/[date]"
          options={{
            headerShown: true,
            title: '',
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="mosque/[orgNr]"
          options={{
            headerShown: true,
            title: '',
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="mosque-guide/[orgNr]"
          options={{
            headerShown: true,
            title: t('mosque.guide.title'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="khutbah/[orgNr]"
          options={{
            headerShown: true,
            title: t('mosque.khutbah'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="whats-new"
          options={{
            headerShown: true,
            title: t('navigation.whatSNew'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="explore"
          options={{
            headerShown: true,
            title: t('more.explore'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="halal"
          options={{
            headerShown: true,
            title: t('halal.halal'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="death-notices"
          options={{
            headerShown: true,
            title: t('more.deathNotices.title'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="calculators"
          options={{
            headerShown: true,
            title: t('more.calculators'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="zakat"
          options={{
            headerShown: true,
            title: t('more.zakat'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="inheritance"
          options={{
            headerShown: true,
            title: t('more.inheritance'),
            headerBackTitle: BACK,
          }}
        />
        <Stack.Screen
          name="feedback"
          options={{
            headerShown: true,
            title: t('navigation.feedback'),
            headerBackTitle: BACK,
          }}
        />
      </Stack>
      <FarewellHost />
      <WhatsNewHost />
      <SurveyHost />
      <WatchAppHost />
      <AdhanOfferHost />
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PostHogProvider client={posthog} autocapture={false}>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <ThemeProvider>
            <RootNavigator />
          </ThemeProvider>
        </PersistQueryClientProvider>
      </PostHogProvider>
    </GestureHandlerRootView>
  );
}
