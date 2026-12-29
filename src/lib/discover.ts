export const DISCOVER_IDS = [
  'tracker',
  'fasting',
  'widgets',
  'lockScreen',
  'jamat',
  'jumuah',
  'duas',
  'tasbih',
  'customize',
  'travel',
  'watch',
  'voice',
  'car',
] as const;

export type DiscoverId = (typeof DISCOVER_IDS)[number];

export type DiscoverContext = {
  platform: string;
  nativeSurfaces: boolean;
  lockScreen: boolean;
  calculated: boolean;
  tracker: boolean;
  duas: boolean;
  tasbih: boolean;
};

export function discoverFeatures(context: DiscoverContext): DiscoverId[] {
  const available: Record<DiscoverId, boolean> = {
    tracker: context.tracker,
    fasting: true,
    widgets: context.nativeSurfaces,
    lockScreen: context.lockScreen,
    jamat: !context.calculated,
    jumuah: !context.calculated,
    duas: context.duas,
    tasbih: context.tasbih,
    customize: true,
    travel: true,
    watch: context.nativeSurfaces,
    voice: context.nativeSurfaces && context.platform === 'ios',
    car: context.nativeSurfaces && context.platform === 'android',
  };
  return DISCOVER_IDS.filter((id) => available[id]);
}

export const TIP_IDS: readonly DiscoverId[] = ['tracker', 'jamat', 'customize', 'tasbih'];
export const TIP_GAP_MS = 3 * 24 * 60 * 60 * 1000;
export const TIP_MIN_ACTIVE_DAYS = 2;

export type TipContext = {
  available: readonly DiscoverId[];
  used: readonly DiscoverId[];
  seen: readonly string[];
  lastTipAt: number | null;
  activeDays: number;
  now: number;
};

export function pickTip(context: TipContext): DiscoverId | null {
  if (context.activeDays < TIP_MIN_ACTIVE_DAYS) return null;
  if (context.lastTipAt != null && context.now - context.lastTipAt < TIP_GAP_MS) return null;
  return (
    TIP_IDS.find(
      (id) =>
        context.available.includes(id) && !context.used.includes(id) && !context.seen.includes(id),
    ) ?? null
  );
}
