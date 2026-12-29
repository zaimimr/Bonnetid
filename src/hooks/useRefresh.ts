import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshPosition } from '@/hooks/useTravelDetection';
import { fullRefreshAllowed } from '@/lib/refreshPolicy';
import { track } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';

const ALWAYS_REFETCHED = new Set(['mosque', 'mosque-jamat-periods', 'mosque-khutbah', 'death-notices', 'funeral-agencies']);
const THROTTLED_SPINNER_MS = 600;

let lastFullRefreshAt = 0;

export function useRefresh(options?: { mosqueList?: boolean }) {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const mosqueList = options?.mosqueList ?? false;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (!fullRefreshAllowed(Date.now(), lastFullRefreshAt)) {
        await new Promise((resolve) => setTimeout(resolve, THROTTLED_SPINNER_MS));
        return;
      }
      lastFullRefreshAt = Date.now();
      track('pull_to_refresh');
      void refreshPosition(true);

      const today = new Date();
      const iso = useSettings.getState().location?.iso;
      await queryClient.refetchQueries({
        type: 'active',
        predicate: (query) => {
          const [head, ...rest] = query.queryKey;
          if (ALWAYS_REFETCHED.has(String(head))) return true;
          if (head === 'mosques' && mosqueList) return true;
          if (
            head === 'prayertimes' &&
            rest[0] === iso &&
            rest[1] === today.getFullYear() &&
            rest[2] === today.getMonth() + 1
          ) {
            return true;
          }
          return query.isStale();
        },
      });
    } finally {
      setRefreshing(false);
    }
  }, [queryClient, mosqueList]);

  return { refreshing, onRefresh };
}
