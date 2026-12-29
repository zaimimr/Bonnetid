import { useSharedPosition } from '@/hooks/useTravelDetection';
import type { HalalCoords } from '@/lib/halal';
import { useSettings } from '@/store/settings';

export function useKnownCoords(): HalalCoords | null {
  const device = useSharedPosition().coords;
  const saved = useSettings((state) => state.location);
  if (device) return device;
  return saved ? { lat: saved.lat, lon: saved.lon } : null;
}
