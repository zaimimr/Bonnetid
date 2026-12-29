import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  EMPTY_FAST_KAZA,
  applyExemptDays,
  foldEarlierRamadans,
  owedFasts,
  parseFastKaza,
  recordMadeUp,
  removeMadeUp,
  setFastDay,
  stepEarlier,
  toggleFastDay,
  type FastKaza,
} from '@/lib/fastKaza';

type FastKazaState = {
  kaza: FastKaza;
  stepEarlier: (delta: number) => void;
  madeUp: (isoDate: string) => void;
  removeMadeUp: (isoDate: string) => void;
  toggleDay: (isoDate: string) => void;
  setDay: (isoDate: string, fasted: boolean) => void;
  syncRamadan: (ramadanDays: string[], exemptSince: string | null, todayIso: string) => void;
};

export const useFastKaza = create<FastKazaState>()(
  persist(
    (set) => ({
      kaza: EMPTY_FAST_KAZA,
      stepEarlier: (delta) => set((state) => ({ kaza: stepEarlier(state.kaza, delta) })),
      madeUp: (isoDate) => set((state) => ({ kaza: recordMadeUp(state.kaza, isoDate) })),
      removeMadeUp: (isoDate) => set((state) => ({ kaza: removeMadeUp(state.kaza, isoDate) })),
      toggleDay: (isoDate) => set((state) => ({ kaza: toggleFastDay(state.kaza, isoDate) })),
      setDay: (isoDate, fasted) =>
        set((state) => ({ kaza: setFastDay(state.kaza, isoDate, fasted) })),
      syncRamadan: (ramadanDays, exemptSince, todayIso) =>
        set((state) => {
          const kaza = applyExemptDays(
            ramadanDays.length > 0 ? foldEarlierRamadans(state.kaza, ramadanDays[0]) : state.kaza,
            ramadanDays,
            exemptSince,
            todayIso,
          );
          return kaza === state.kaza ? state : { kaza };
        }),
    }),
    {
      name: 'bonnetid-fast-kaza',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (state) => ({ kaza: state.kaza }),
      merge: (persisted, current) => ({
        ...current,
        kaza: parseFastKaza((persisted as { kaza?: unknown } | null)?.kaza),
      }),
    },
  ),
);

export function useOwedFasts(): number {
  return useFastKaza((state) => owedFasts(state.kaza));
}
