import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { addSaved, removeSaved, type SavedZakat } from '@/lib/zakatSaved';

type ZakatSavedStore = {
  saved: SavedZakat[];
  save: (entry: SavedZakat) => void;
  remove: (id: string) => void;
};

export const useZakatSavedStore = create<ZakatSavedStore>()(
  persist(
    (set) => ({
      saved: [],
      save: (entry) => set((state) => ({ saved: addSaved(state.saved, entry) })),
      remove: (id) => set((state) => ({ saved: removeSaved(state.saved, id) })),
    }),
    {
      name: 'bonnetid-zakat-saved',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: ({ saved }) => ({ saved }),
    },
  ),
);
