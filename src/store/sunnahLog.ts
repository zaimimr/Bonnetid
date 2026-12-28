import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  parseSunnahLog,
  pruneSunnahLog,
  toggleSunnah,
  type SunnahKind,
  type SunnahLog,
} from '@/lib/sunnahLog';

type SunnahLogState = {
  enabled: boolean;
  days: SunnahLog;
  setEnabled: (enabled: boolean) => void;
  toggle: (isoDate: string, kind: SunnahKind) => void;
};

export const useSunnahLog = create<SunnahLogState>()(
  persist(
    (set, get) => ({
      enabled: false,
      days: {},
      setEnabled: (enabled) => set({ enabled }),
      toggle: (isoDate, kind) =>
        set({ days: pruneSunnahLog(toggleSunnah(get().days, isoDate, kind), new Date()) }),
    }),
    {
      name: 'bonnetid-sunnah-log',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (state) => ({ enabled: state.enabled, days: state.days }),
      merge: (persisted, current) => {
        const saved = persisted as { enabled?: unknown; days?: unknown } | undefined;
        return {
          ...current,
          enabled: saved?.enabled === true,
          days: parseSunnahLog(saved?.days),
        };
      },
    },
  ),
);
