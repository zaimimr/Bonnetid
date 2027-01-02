import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import * as Device from 'expo-device';
import * as Updates from 'expo-updates';
import PostHog from 'posthog-react-native';
import { Platform } from 'react-native';
import { isTestFlight } from '../../modules/prayer-widget';
import { isIrnApp } from './appIdentity';
import { bodylessResponse } from './bodylessResponse';
import { useSession } from '@/store/session';

const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '';
const POSTHOG_HOST = 'https://eu.i.posthog.com';

export const analyticsActive = POSTHOG_KEY.length > 0;

class AppPostHog extends PostHog {
  async fetch(...args: Parameters<PostHog['fetch']>) {
    return bodylessResponse(await super.fetch(...args));
  }
}

export const posthog = new AppPostHog(analyticsActive ? POSTHOG_KEY : 'phc_disabled', {
  host: POSTHOG_HOST,
  disabled: !analyticsActive,
  captureAppLifecycleEvents: true,
  capturePushNotificationSubscriptions: false,
  enableSessionReplay: analyticsActive && !isRunningInExpoGo(),
  sessionReplayConfig: {
    maskAllTextInputs: false,
    maskAllImages: false,
    captureLog: false,
  },
  errorTracking: {
    autocapture: {
      uncaughtExceptions: true,
      unhandledRejections: true,
      nativeCrashes: !isRunningInExpoGo(),
      androidNdkCrashes: !isRunningInExpoGo(),
    },
  },
});

function distribution(): 'dev' | 'qa' | 'prod' {
  if (__DEV__) return 'dev';
  return isTestFlight() ? 'qa' : 'prod';
}

function formFactor(): 'phone' | 'tablet' | 'automotive' | 'tv' {
  if (Platform.OS === 'android' && Platform.constants.uiMode === 'car') return 'automotive';
  if (Platform.OS === 'android' && Platform.constants.uiMode === 'tv') return 'tv';
  return Device.deviceType === Device.DeviceType.TABLET ? 'tablet' : 'phone';
}

const appListing = isIrnApp ? 'irn' : 'legacy';

void posthog.register({
  app_name: 'bonnetid',
  app_listing: appListing,
  distribution: distribution(),
  form_factor: formFactor(),
  update_channel: Updates.channel ?? 'none',
  runtime_version: Updates.runtimeVersion ?? 'none',
  bundle: Updates.isEmbeddedLaunch ? 'embedded' : 'ota',
  update_id: Updates.updateId ?? 'none',
});
posthog.setPersonPropertiesForFlags({ app_listing: appListing, form_factor: formFactor() }, false);

export type TrackProps = Record<string, string | number | boolean>;

export function appVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

export function track(event: string, props?: TrackProps) {
  posthog.capture(event, props);
}

export function trackError(error: unknown, source: string, extra?: TrackProps) {
  useSession.getState().setErrorTracked();
  posthog.captureException(error, { source, ...extra });
}
