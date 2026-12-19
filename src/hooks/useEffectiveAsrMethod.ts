import { useMosque } from '@/api/queries';
import {
  useActiveLocation,
  useActiveMosque,
  useSettings,
  type AsrMethodPreference,
} from '@/store/settings';

export function toPreference(
  method: 'IRN' | 'SHADOW_1X' | 'SHADOW_2X' | 'WUSTA' | 'NONE' | string | null | undefined,
): AsrMethodPreference | null {
  if (method === 'IRN') return 'irn';
  if (method === 'SHADOW_1X') return 'shadow_1x';
  if (method === 'SHADOW_2X') return 'shadow_2x';
  if (method === 'WUSTA') return 'wusta';
  return null;
}

function useMosqueAsrOverrideIn(iso: string): AsrMethodPreference | null {
  const mosque = useActiveMosque();
  const { data } = useMosque(mosque?.orgNr ?? '', { enabled: mosque != null });
  if (!mosque || !data) return null;
  if (data.location_iso !== iso) return null;
  return toPreference(data.asr_method);
}

export function useMosqueAsrOverride(): AsrMethodPreference | null {
  return useMosqueAsrOverrideIn(useActiveLocation().iso);
}

export function useAsrMethodIn(iso: string): AsrMethodPreference {
  const override = useMosqueAsrOverrideIn(iso);
  const chosen = useSettings((state) => state.asrMethod);
  return override ?? chosen ?? 'irn';
}

export function useEffectiveAsrMethod(): AsrMethodPreference {
  return useAsrMethodIn(useActiveLocation().iso);
}
