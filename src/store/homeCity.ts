import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { homeCityIso, observeCity, type CityDays } from '@/lib/homeCity';
import { isoDateKey } from '@/lib/time';
import type { SavedLocation } from '@/store/settings';

type HomeCityState = {
  days: CityDays;
  places: Record<string, SavedLocation>;
  observe: (location: SavedLocation) => void;
};

export const useHomeCityStore = create<HomeCityState>()(
  persist(
    (set, get) => ({
      days: {},
      places: {},
      observe: (location) => {
        if (location.mode !== 'norway' || !useHomeCityStore.persist.hasHydrated()) return;
        const { days, places } = get();
        const nextDays = observeCity(days, isoDateKey(new Date()), location.iso);
        if (nextDays === days && places[location.iso]) return;
        const seen = new Set(Object.values(nextDays));
        const nextPlaces = Object.fromEntries(
          Object.entries({ ...places, [location.iso]: location }).filter(([iso]) => seen.has(iso)),
        );
        set({ days: nextDays, places: nextPlaces });
      },
    }),
    {
      name: 'bonnetid-home-city',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);

export function useHomeCity(location: SavedLocation): SavedLocation | null {
  const days = useHomeCityStore((state) => state.days);
  const places = useHomeCityStore((state) => state.places);
  if (location.mode !== 'norway') return null;
  const iso = homeCityIso(days);
  if (!iso || iso === location.iso) return null;
  return places[iso] ?? null;
}
