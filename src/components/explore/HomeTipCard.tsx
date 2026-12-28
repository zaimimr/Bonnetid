import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useIsFocused } from 'expo-router';
import { Icon } from '@/components/icons';
import { AppText, Card, enterUp, IconButton } from '@/components/ui';
import { DEFAULT_HOME_LAYOUT, DEFAULT_SHORTCUTS, DEFAULT_TAB_SLOTS } from '@/lib/customization';
import { pickTip, type DiscoverId } from '@/lib/discover';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import { useSession } from '@/store/session';
import { useSettings } from '@/store/settings';
import { useTasbihStore } from '@/store/tasbih';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import { useExploreItems } from './useExploreItems';

const TIP_DELAY_MS = 7000;

function usedFeatures(): DiscoverId[] {
  const settings = useSettings.getState();
  const customized =
    JSON.stringify([settings.homeLayout, settings.tabSlots, settings.shortcuts]) !==
    JSON.stringify([DEFAULT_HOME_LAYOUT, DEFAULT_TAB_SLOTS, DEFAULT_SHORTCUTS]);
  const used: Record<string, boolean> = {
    tracker: settings.prayerTrackerEnabled,
    jamat: settings.mosque != null,
    customize: customized,
    tasbih: Object.keys(useTasbihStore.getState().totals).length > 0,
  };
  return (Object.keys(used) as DiscoverId[]).filter((id) => used[id]);
}

export function HomeTipCard() {
  const theme = useTheme();
  const focused = useIsFocused();
  const items = useExploreItems();
  const openedFromNotification = useSession((state) => state.openedFromNotification);
  const interruption = useSession((state) => state.interruption);
  const [tip, setTip] = useState<DiscoverId | null>(null);
  const available = items.map((item) => item.id).join(',');

  useEffect(() => {
    if (!focused || openedFromNotification || interruption != null) return;
    const timer = setTimeout(() => {
      const settings = useSettings.getState();
      const now = Date.now();
      const picked = pickTip({
        available: available.split(',') as DiscoverId[],
        used: usedFeatures(),
        seen: settings.seenTips,
        lastTipAt: settings.lastTipAt,
        activeDays: settings.activeDays.length,
        now,
      });
      if (!picked || !useSession.getState().claimInterruption('tip')) return;
      settings.markTipSeen(picked, now);
      track('home_tip_shown', { feature: picked });
      setTip(picked);
    }, TIP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [focused, openedFromNotification, interruption, available]);

  const item = items.find((candidate) => candidate.id === tip);
  if (!item) return null;

  return (
    <Animated.View entering={enterUp()}>
      <Card
        rounded="xl"
        padding="md"
        onPress={() => {
          track('home_tip_opened', { feature: item.id });
          setTip(null);
          item.open?.();
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Icon name={item.icon} size={24} color={theme.colors.primary} />
          <View style={{ flex: 1 }}>
            <AppText weight="semibold">{item.title}</AppText>
            {item.body ? (
              <AppText size="sm" tone="textMuted">
                {item.body}
              </AppText>
            ) : null}
          </View>
          <IconButton
            name="x"
            accessibilityLabel={t('common.close')}
            onPress={() => {
              track('home_tip_dismissed', { feature: item.id });
              setTip(null);
            }}
          />
        </View>
      </Card>
    </Animated.View>
  );
}
