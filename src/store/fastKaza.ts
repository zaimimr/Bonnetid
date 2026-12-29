import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  EMPTY_FAST_KAZA,
  applyExemptDays,
  parseFastKaza,
  recordMadeUp,
  setOwed,
  toggleFastDay,
  undoMadeUp,
  type FastKaza,
} from '@/lib/fastKaza';

type FastKazaState = {
  kaza: FastKaza;
  setOwed: (owed: number) => void;
  madeUp: (isoDate: string) => void;
  undoMadeUp: (isoDate: string) => void;
  toggleDay: (isoDate: string, hijriYear: number | null) => void;
  applyExempt: (
    ramadanDays: string[],
    hijriYear: number | null,
    exemptSince: string | null,
    todayIso: string,
  ) => void;
};

export const useFastKaza = create<FastKazaState>()(
  persist(
    (set) => ({
      kaza: EMPTY_FAST_KAZA,
      setOwed: (owed) => set((state) => ({ kaza: setOwed(state.kaza, owed) })),
      madeUp: (isoDate) => set((state) => ({ kaza: recordMadeUp(state.kaza, isoDate) })),
      undoMadeUp: (isoDate) => set((state) => ({ kaza: undoMadeUp(state.kaza, isoDate) })),
      toggleDay: (isoDate, hijriYear) =>
        set((state) => ({ kaza: toggleFastDay(state.kaza, isoDate, hijriYear) })),
      applyExempt: (ramadanDays, hijriYear, exemptSince, todayIso) =>
        set((state) => {
          const kaza = applyExemptDays(state.kaza, ramadanDays, hijriYear, exemptSince, todayIso);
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
