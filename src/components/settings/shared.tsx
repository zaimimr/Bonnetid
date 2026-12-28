import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { AppText, Screen } from '@/components/ui';
import { requestNotificationPermission } from '@/lib/notifications';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';
import { spacing } from '@/theme/tokens';
import {
  dynamicIslandAvailable,
  liveActivitiesEnabled,
  prayerWidgetAvailable,
} from '../../../modules/prayer-widget';

export const lockScreenSupported =
  prayerWidgetAvailable && (Platform.OS === 'android' || liveActivitiesEnabled());
export const hasIsland = Platform.OS === 'ios' && dynamicIslandAvailable();
export const widgetJamatSupported = Platform.OS === 'android' && prayerWidgetAvailable;

export const ROW = { paddingHorizontal: spacing.md } as const;

export const ON = t('settings.on');
export const TRACKER_TITLE = t('settings.lockScreenAndPrayer');
export const OFF = t('settings.off');

export function useLockScreenToggle() {
  const setLiveActivityEnabled = useSettings((state) => state.setLiveActivityEnabled);
  return async (value: boolean) => {
    const enabled =
      value && Platform.OS === 'android' ? await requestNotificationPermission() : value;
    setLiveActivityEnabled(enabled);
    track('lock_screen_toggled', { enabled });
  };
}

export function SettingsPage({ children }: { children: ReactNode }) {
  return (
    <Screen scroll edges={[]}>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg, marginBottom: spacing.xl }}>
        {children}
      </View>
    </Screen>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
      <AppText size="sm" weight="semibold" tone="textSecondary">
        {label}
      </AppText>
      {children}
    </View>
  );
}
