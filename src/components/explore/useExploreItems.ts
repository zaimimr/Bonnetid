import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import type { IconName } from '@/components/icons';
import { hasIsland, lockScreenSupported } from '@/components/settings/shared';
import { useFeature } from '@/hooks/useFeature';
import { discoverFeatures, type DiscoverId } from '@/lib/discover';
import { t } from '@/lib/i18n';
import { useHomeEdit } from '@/store/homeEdit';
import { useActiveMosque, useIsCalculatedMode, useSettings } from '@/store/settings';
import { prayerWidgetAvailable } from '../../../modules/prayer-widget';

export type ExploreItem = {
  id: DiscoverId;
  icon: IconName;
  title: string;
  body?: string;
  steps?: string;
  open?: () => void;
};

const ios = Platform.OS === 'ios';

export function useExploreItems(): ExploreItem[] {
  const router = useRouter();
  const calculated = useIsCalculatedMode();
  const mosque = useActiveMosque();
  const tracker = useFeature('prayer-tracker');
  const duas = useFeature('duas');
  const tasbih = useFeature('tasbih');
  const trackerEnabled = useSettings((state) => state.prayerTrackerEnabled);
  const openEditor = useHomeEdit((state) => state.open);

  const items: Record<DiscoverId, Omit<ExploreItem, 'id'>> = {
    tracker: {
      icon: 'prayer-tracker',
      title: t('navigation.prayerTracker'),
      body: t('settings.tickOffThePrayers'),
      open: () => router.push(trackerEnabled ? '/tracker' : '/settings-tracker'),
    },
    fasting: {
      icon: 'lantern',
      title: t('tracker.fasting'),
      body: t('tracker.fastingBody'),
      open: () => router.push('/fasting'),
    },
    widgets: {
      icon: 'squares-four',
      title: t('more.exploreWidgets'),
      body: t('onboarding.newAppWidgetsBody'),
      steps: ios ? t('more.exploreWidgetsIos') : t('more.exploreWidgetsAndroid'),
    },
    lockScreen: {
      icon: 'timer',
      title: ios ? t('settings.countdownOnTheLock') : t('settings.prayerCardOnThe'),
      body: ios
        ? hasIsland
          ? t('settings.alsoInTheDynamic')
          : undefined
        : t('settings.countdownWithPrayedAnd'),
      open: () => router.push('/settings-tracker'),
    },
    jamat: {
      icon: 'users-three',
      title: t('onboarding.newAppJamat'),
      body: t('onboarding.newAppJamatBody'),
      open: () =>
        mosque
          ? router.push({ pathname: '/mosque/[orgNr]', params: { orgNr: mosque.orgNr } })
          : router.push('/mosque-picker'),
    },
    jumuah: {
      icon: 'minbar',
      title: t('prayer.jumuahNearby'),
      body: t('more.exploreJumuahBody'),
      open: () => router.push({ pathname: '/mosques', params: { jumuah: '1' } }),
    },
    duas: {
      icon: 'dua-hands',
      title: t('navigation.duaAndDhikr'),
      body: t('whatsNew.duasForPrayerRamadan'),
      open: () => router.push('/duas'),
    },
    tasbih: {
      icon: 'tasbih',
      title: t('navigation.tasbih'),
      body: t('whatsNew.countDhikrAfterPrayer'),
      open: () => router.push('/tasbih'),
    },
    customize: {
      icon: 'sliders-horizontal',
      title: t('customize.customize'),
      body: t('whatsNew.customizeBody'),
      open: () => {
        openEditor('explore');
        router.navigate('/');
      },
    },
    travel: {
      icon: 'airplane',
      title: t('travel.travelMode'),
      body: t('more.exploreTravelBody'),
    },
    watch: {
      icon: 'watch',
      title: ios ? 'Apple Watch' : 'Wear OS',
      body: ios ? t('whatsNew.theNextPrayerAnd') : t('whatsNew.theNextPrayerAnd2'),
      steps: ios ? t('common.watchApp.steps') : t('more.exploreWatchAndroid'),
    },
    voice: {
      icon: 'microphone',
      title: 'Siri',
      body: t('whatsNew.askSiriNarEr'),
    },
    car: {
      icon: 'car',
      title: 'Android Auto',
      body: t('whatsNew.seeTheNextPrayer'),
    },
  };

  return discoverFeatures({
    platform: Platform.OS,
    nativeSurfaces: prayerWidgetAvailable,
    lockScreen: lockScreenSupported,
    calculated,
    tracker,
    duas,
    tasbih,
  }).map((id) => ({ id, ...items[id] }));
}
