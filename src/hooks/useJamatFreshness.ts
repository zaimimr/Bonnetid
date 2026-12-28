import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { fetchJamatChangedSince } from '@/api/endpoints';
import type { MosqueJamat } from '@/api/types';
import { useEffectiveAsrMethod } from '@/hooks/useEffectiveAsrMethod';
import { usePrayerMonth, zoneFor } from '@/hooks/usePrayerMonth';
import { buildDaySchedule, nextPrayerDay } from '@/lib/prayerSchedule';
import {
  deferredCheckAt,
  firstCheckAt,
  latestUpdatedAt,
  nextCheckAt,
  quietWindowEnd,
} from '@/lib/refreshPolicy';
import { parseDayKey, todayKey } from '@/lib/time';
import { useServiceStatus } from '@/store/serviceStatus';
import { useActiveLocation, useActiveMosque } from '@/store/settings';

const STORAGE_KEY = 'bonnetid-jamat-check';
const DAY = 24 * 60 * 60 * 1000;

type CheckState = { orgNr: string; nextAt: number };

let state: CheckState | null | undefined;
let running = false;

async function loadState(): Promise<CheckState | null> {
  if (state !== undefined) return state;
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    state = stored ? (JSON.parse(stored) as CheckState) : null;
  } catch {
    state = null;
  }
  return state;
}

function saveState(next: CheckState) {
  state = next;
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

async function verifyJamat(queryClient: QueryClient, orgNr: string) {
  const key = ['mosque-jamat-periods', orgNr];
  const periods = queryClient.getQueryData<MosqueJamat[]>(key);
  if (!periods) return;
  saveState({ orgNr, nextAt: nextCheckAt(Date.now(), Math.random()) });

  const changed = await fetchJamatChangedSince(orgNr, latestUpdatedAt(periods));
  if (!changed) {
    queryClient.setQueryData(key, periods, { updatedAt: Date.now() });
    return;
  }
  await Promise.all([
    queryClient.refetchQueries({ queryKey: key }),
    queryClient.refetchQueries({ queryKey: ['mosque', orgNr] }),
  ]);
}

export async function checkJamatNow(queryClient: QueryClient, orgNr: string) {
  if (running) return;
  running = true;
  try {
    await verifyJamat(queryClient, orgNr);
  } catch {
    return;
  } finally {
    running = false;
  }
}

async function checkJamat(queryClient: QueryClient, orgNr: string, adhanTimes: number[]) {
  if (running) return;
  running = true;
  try {
    const stored = await loadState();
    const nowMs = Date.now();
    if (stored?.orgNr !== orgNr) {
      saveState({ orgNr, nextAt: firstCheckAt(nowMs, Math.random()) });
      return;
    }
    if (nowMs < stored.nextAt) return;

    const quietEnd = quietWindowEnd(nowMs, adhanTimes);
    if (quietEnd != null) {
      saveState({ orgNr, nextAt: deferredCheckAt(quietEnd, Math.random()) });
      return;
    }

    await verifyJamat(queryClient, orgNr);
  } catch {
    return;
  } finally {
    running = false;
  }
}

export function useJamatFreshness(now: Date) {
  const queryClient = useQueryClient();
  const mosque = useActiveMosque();
  const location = useActiveLocation();
  const asrMethod = useEffectiveAsrMethod();
  const zone = zoneFor(location);
  const down = useServiceStatus((status) => status.down);
  const month = usePrayerMonth(location, now.getFullYear(), now.getMonth() + 1);
  const dayKey = todayKey(now);

  const adhanTimes = useMemo(() => {
    const rows = month.data ?? [];
    const today = parseDayKey(dayKey).getTime();
    return rows.flatMap((row) => {
      const day = parseDayKey(row.date);
      if (Math.abs(day.getTime() - today) > 1.5 * DAY) return [];
      return buildDaySchedule(row, day, asrMethod, zone, nextPrayerDay(rows, row))
        .filter((entry) => entry.isPrayer)
        .map((entry) => entry.date.getTime());
    });
  }, [month.data, dayKey, asrMethod, zone]);

  const orgNr = mosque?.orgNr;

  useEffect(() => {
    if (!orgNr || down || AppState.currentState !== 'active') return;
    void checkJamat(queryClient, orgNr, adhanTimes);
  }, [now, orgNr, down, adhanTimes, queryClient]);
}
