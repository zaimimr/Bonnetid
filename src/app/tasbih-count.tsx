import { useEffect, useSyncExternalStore } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TasbihCounter } from '@/components/tasbih/TasbihCounter';
import { useTasbih } from '@/components/tasbih/useTasbih';
import { FeatureGate } from '@/components/FeatureGate';
import { FREE_ID } from '@/lib/tasbih';
import { useTasbihStore } from '@/store/tasbih';

function TasbihCountScreen() {
  const router = useRouter();
  const { series, from, resume } = useLocalSearchParams<{ series?: string; from?: string; resume?: string }>();
  const id = series ?? FREE_ID;
  const session = useTasbih(id, resume === '1');
  const hydrated = useSyncExternalStore(useTasbihStore.persist.onFinishHydration, useTasbihStore.persist.hasHydrated);
  const missing = id !== FREE_ID && session.series === null;

  useEffect(() => {
    if (!missing || !hydrated) return;
    if (router.canGoBack()) router.back();
    else router.replace('/tasbih');
  }, [missing, hydrated, router]);

  if (missing) return null;
  return <TasbihCounter session={session} fromDuas={from === 'duas'} />;
}

export default function TasbihCountRoute() {
  return (
    <FeatureGate flag="tasbih">
      <TasbihCountScreen />
    </FeatureGate>
  );
}
