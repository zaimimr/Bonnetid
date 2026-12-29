import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { useFeatureFlagResult } from 'posthog-react-native';
import { flagResultEnabled, flagPending, type FeatureFlag, type OptInFlag } from '@/lib/featureFlags';
import { posthog } from '@/lib/telemetry';

const FLAG_WAIT_MS = 4000;

export function FeatureGate({ flag, children }: { flag: FeatureFlag | OptInFlag; children: ReactNode }) {
  const result = useFeatureFlagResult(flag, posthog);
  const enabled = flagResultEnabled(flag, result);
  const [waited, setWaited] = useState(false);
  const waiting = flagPending(flag, result) && !waited;
  const router = useRouter();

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaited(true), FLAG_WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  useEffect(() => {
    if (enabled || waiting) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [enabled, waiting, router]);

  return enabled ? children : null;
}
