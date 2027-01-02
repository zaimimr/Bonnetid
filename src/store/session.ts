import { create } from 'zustand';

export type Interruption = 'review' | 'survey' | 'whats_new' | 'watch_app' | 'handoff' | 'tip' | 'adhan_offer';

type SessionState = {
  interruption: Interruption | null;
  openedFromNotification: boolean;
  splashHidden: boolean;
  errorTracked: boolean;
  notificationSyncs: number;
  claimInterruption: (kind: Interruption) => boolean;
  setOpenedFromNotification: () => void;
  setSplashHidden: () => void;
  setErrorTracked: () => void;
  markNotificationsSynced: () => void;
};

export const useSession = create<SessionState>()((set, get) => ({
  interruption: null,
  openedFromNotification: false,
  splashHidden: false,
  errorTracked: false,
  notificationSyncs: 0,
  claimInterruption: (kind) => {
    if (get().interruption != null) return false;
    set({ interruption: kind });
    return true;
  },
  setOpenedFromNotification: () => set({ openedFromNotification: true }),
  setSplashHidden: () => set({ splashHidden: true }),
  setErrorTracked: () => set({ errorTracked: true }),
  markNotificationsSynced: () => set((state) => ({ notificationSyncs: state.notificationSyncs + 1 })),
}));
