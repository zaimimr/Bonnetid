export const FEATURE_FLAGS = ['duas', 'tasbih', 'mosque-donation', 'qibla-ar', 'prayer-tracker'] as const;
export const OPT_IN_FLAGS = ['halal-scanner'] as const;

export type FeatureFlag = (typeof FEATURE_FLAGS)[number];
export type OptInFlag = (typeof OPT_IN_FLAGS)[number];

type FlagResult = { enabled: boolean } | undefined;

export function flagEnabled(value: boolean | string | undefined): boolean {
  return value !== false;
}

export function featureResultEnabled(result: FlagResult): boolean {
  return result?.enabled !== false;
}

export function featureEnabled(flag: FeatureFlag | OptInFlag, result: FlagResult): boolean {
  if ((OPT_IN_FLAGS as readonly string[]).includes(flag)) return result?.enabled === true;
  return featureResultEnabled(result);
}

export function flagPending(flag: FeatureFlag | OptInFlag, result: FlagResult): boolean {
  return (OPT_IN_FLAGS as readonly string[]).includes(flag) && result === undefined;
}
