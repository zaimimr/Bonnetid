import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  EMPTY_FAST_KAZA,
  adjustOwed,
  madeUpOne,
  markMissedDay,
  parseFastKaza,
  unmarkMissedDay,
  type FastKaza,
} from '@/lib/fastKaza';

type FastKazaState = {
  kaza: FastKaza;
  adjust: (delta: number) => void;
  madeUp: () => void;
  markMissed: (isoDate: string) => void;
  unmarkMissed: (isoDate: string) => void;
};

export const useFastKaza = create<FastKazaState>()(
  persist(
    (set) => ({
      kaza: EMPTY_FAST_KAZA,
      adjust: (delta) => set((state) => ({ kaza: adjustOwed(state.kaza, delta) })),
      madeUp: () => set((state) => ({ kaza: madeUpOne(state.kaza) })),
      markMissed: (isoDate) => set((state) => ({ kaza: markMissedDay(state.kaza, isoDate) })),
      unmarkMissed: (isoDate) => set((state) => ({ kaza: unmarkMissedDay(state.kaza, isoDate) })),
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
