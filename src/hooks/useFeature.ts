import { useFeatureFlagResult } from 'posthog-react-native';
import {
  flagResultEnabled,
  optInResultEnabled,
  type FeatureFlag,
  type OptInFlag,
} from '@/lib/featureFlags';
import { posthog } from '@/lib/telemetry';

export function useFeature(flag: FeatureFlag | OptInFlag): boolean {
  return flagResultEnabled(flag, useFeatureFlagResult(flag, posthog));
}

export function useOptInFeature(flag: OptInFlag): boolean {
  return optInResultEnabled(useFeatureFlagResult(flag, posthog));
}
