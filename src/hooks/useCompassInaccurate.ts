import { useEffect, useState } from 'react';
import {
  STEADY_COMPASS_ACCURACY,
  isCompassAccuracySettled,
  isLowCompassAccuracy,
  trackCompassAccuracy,
} from '@/lib/compassHeading';

const CHECK_INTERVAL_MS = 250;

export function useCompassInaccurate(accuracy: number | null, active: boolean): boolean {
  const [state, setState] = useState(STEADY_COMPASS_ACCURACY);
  const low = active && isLowCompassAccuracy(accuracy);
  const settled = isCompassAccuracySettled(state, low);

  useEffect(() => {
    if (settled) return;
    const timer = setInterval(
      () => setState((previous) => trackCompassAccuracy(previous, low, Date.now())),
      CHECK_INTERVAL_MS,
    );
    return () => clearInterval(timer);
  }, [low, settled]);

  return active && state.inaccurate;
}
