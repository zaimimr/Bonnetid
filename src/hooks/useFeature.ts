import { useFeatureFlagResult } from 'posthog-react-native';
import { flagResultEnabled, type FeatureFlag, type OptInFlag } from '@/lib/featureFlags';
import { posthog } from '@/lib/telemetry';

export function useFeature(flag: FeatureFlag | OptInFlag): boolean {
  return flagResultEnabled(flag, useFeatureFlagResult(flag, posthog));
}
