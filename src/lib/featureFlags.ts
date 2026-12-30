export const FEATURE_FLAGS = ['duas', 'tasbih', 'mosque-donation', 'qibla-ar', 'prayer-tracker', 'adhan-sound-offer'] as const;

export type FeatureFlag = (typeof FEATURE_FLAGS)[number];

export const OPT_IN_FLAGS = [
  'forbidden-times',
  'mosque-guide',
  'khutbah',
  'halal-places',
  'dua-morning-evening',
  'halal-scanner',
  'death-notices',
  'zakat',
  'inheritance',
  'clock-12h',
] as const;

export type OptInFlag = (typeof OPT_IN_FLAGS)[number];

export function flagEnabled(value: boolean | string | undefined): boolean {
  return value !== false;
}

export function featureResultEnabled(result: { enabled: boolean } | undefined): boolean {
  return result?.enabled !== false;
}

export const PREVIEW_FEATURES = process.env.EXPO_PUBLIC_PREVIEW_FEATURES === '1';

export function optInResultEnabled(
  result: { enabled: boolean } | undefined,
  preview: boolean = PREVIEW_FEATURES,
): boolean {
  return preview || result?.enabled === true;
}

export function flagResultEnabled(
  flag: FeatureFlag | OptInFlag,
  result: { enabled: boolean } | undefined,
  preview: boolean = PREVIEW_FEATURES,
): boolean {
  return (OPT_IN_FLAGS as readonly string[]).includes(flag)
    ? optInResultEnabled(result, preview)
    : featureResultEnabled(result);
}

export function flagPending(
  flag: FeatureFlag | OptInFlag,
  result: { enabled: boolean } | undefined,
  preview: boolean = PREVIEW_FEATURES,
): boolean {
  return !preview && (OPT_IN_FLAGS as readonly string[]).includes(flag) && result === undefined;
}
