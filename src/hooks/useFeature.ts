import { useFeatureFlagResult } from 'posthog-react-native';
import { featureEnabled, type FeatureFlag, type OptInFlag } from '@/lib/featureFlags';
import { posthog } from '@/lib/telemetry';

export function useFeature(flag: FeatureFlag | OptInFlag): boolean {
  return featureEnabled(flag, useFeatureFlagResult(flag, posthog));
}
