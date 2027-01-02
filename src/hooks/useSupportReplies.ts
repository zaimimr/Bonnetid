import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { addSupportReplyListener, registerSupportPush } from '@/lib/notifications';
import { track } from '@/lib/telemetry';
import { useSession } from '@/store/session';
import { useOnboardingDone, useSettings, useSettingsHydrated } from '@/store/settings';

const FOREGROUND_REFRESH_MS = 5 * 60 * 1000;
const THREAD_KEY = { queryKey: ['support-thread'] };

export function useSupportReplies() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const hydrated = useSettingsHydrated();
  const onboardingDone = useOnboardingDone();
  const hasTicket = useSettings((state) => state.supportTicketId != null);
  const ready = hydrated && onboardingDone;

  useEffect(() => {
    if (ready && hasTicket) registerSupportPush().catch(() => {});
  }, [ready, hasTicket]);

  useEffect(() => {
    if (!ready) return;
    let remove: (() => void) | null = null;
    let cancelled = false;
    addSupportReplyListener({
      onReceive: () => void queryClient.invalidateQueries(THREAD_KEY),
      onOpen: () => {
        if (cancelled) return;
        useSession.getState().setOpenedFromNotification();
        track('support_push_opened');
        void queryClient.invalidateQueries(THREAD_KEY);
        router.navigate('/feedback');
      },
    })
      .then((unsubscribe) => {
        if (cancelled) unsubscribe();
        else remove = unsubscribe;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      remove?.();
    };
  }, [ready, queryClient, router]);

  useEffect(() => {
    if (!hasTicket) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void queryClient.invalidateQueries({
        ...THREAD_KEY,
        predicate: (query) => Date.now() - query.state.dataUpdatedAt > FOREGROUND_REFRESH_MS,
      });
    });
    return () => subscription.remove();
  }, [hasTicket, queryClient]);
}
