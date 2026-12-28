import { useEffect } from 'react';
import { useMosque } from '@/api/queries';
import { savedMosqueWithFreshName } from '@/lib/mosqueName';
import { useActiveMosque, useSettings } from '@/store/settings';

export function useSavedMosqueName() {
  const saved = useActiveMosque();
  const setMosque = useSettings((state) => state.setMosque);
  const fetched = useMosque(saved?.orgNr ?? '', { enabled: saved != null }).data;

  useEffect(() => {
    const renamed = savedMosqueWithFreshName(saved, fetched);
    if (renamed) setMosque(renamed);
  }, [saved, fetched, setMosque]);
}
