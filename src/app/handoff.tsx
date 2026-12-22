import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/ui';
import { NewAppWelcome } from '@/components/onboarding/NewAppWelcome';
import { isIrnApp } from '@/lib/appIdentity';
import { handoffPlaces, readHandoffPayload } from '@/lib/handoff';
import {
  applyHandoff,
  dropSharedHandoff,
  markMovedInOldApp,
  sharedHandoffPayload,
} from '@/lib/handoffTransfer';
import { useOldAppUpgrade } from '@/hooks/useOldAppUpgrade';
import { t } from '@/lib/i18n';
import { requestNotificationPermission } from '@/lib/notifications';
import { track, trackError } from '@/lib/telemetry';
import { useSettings, useSettingsHydrated } from '@/store/settings';
import { spacing } from '@/theme/tokens';

export default function HandoffScreen() {
  const hydrated = useSettingsHydrated();
  if (!hydrated) return null;
  return <HandoffImport />;
}

function HandoffImport() {
  const { data } = useLocalSearchParams<{ data?: string }>();
  const router = useRouter();
  useOldAppUpgrade();
  const shared = typeof data !== 'string';
  const [payload] = useState(() => {
    if (!isIrnApp || useSettings.getState().onboardingDone) return null;
    return typeof data === 'string' ? readHandoffPayload(data) : sharedHandoffPayload();
  });

  useEffect(() => {
    if (!payload) return;
    applyHandoff(payload).then(
      () => {
        if (shared) markMovedInOldApp();
        track('handoff_imported', { source: shared ? 'shared' : 'link' });
      },
      (error) => {
        dropSharedHandoff();
        trackError(error, 'handoff_import');
      },
    );
  }, [payload, shared]);

  if (!payload) return <Redirect href="/" />;

  const start = async () => {
    if (useSettings.getState().notificationsEnabled) {
      await requestNotificationPermission().catch(() => false);
    }
    router.replace('/');
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingTop: spacing.xl }}>
        <NewAppWelcome
          carriedOver={[
            handoffPlaces(payload).join(' · ') || t('onboarding.carriedOverFallback'),
            ...(shared ? [t('onboarding.deleteOldApp')] : []),
          ].join('\n')}
          onNext={start}
        />
      </View>
    </Screen>
  );
}
