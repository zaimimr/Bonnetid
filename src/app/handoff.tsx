import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/ui';
import { NewAppWelcome } from '@/components/onboarding/NewAppWelcome';
import { isIrnApp } from '@/lib/appIdentity';
import { handoffPlaces, readHandoffPayload } from '@/lib/handoff';
import { applyHandoff } from '@/lib/handoffTransfer';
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
  const [payload] = useState(() =>
    isIrnApp && typeof data === 'string' && !useSettings.getState().onboardingDone
      ? readHandoffPayload(data)
      : null,
  );

  useEffect(() => {
    if (!payload) return;
    applyHandoff(payload).then(
      () => track('handoff_imported'),
      (error) => trackError(error, 'handoff_import'),
    );
  }, [payload]);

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
          carriedOver={handoffPlaces(payload).join(' · ') || t('onboarding.carriedOverFallback')}
          onNext={start}
        />
      </View>
    </Screen>
  );
}
