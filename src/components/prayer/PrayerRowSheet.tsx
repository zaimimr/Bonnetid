import { View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AppText, SegmentedControl, Sheet, Toggle } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { t } from '@/lib/i18n';
import type { BellMode } from '@/lib/prayerBell';
import { track } from '@/lib/telemetry';
import { useSettings, type NotifiablePrayer } from '@/store/settings';
import { spacing } from '@/theme/tokens';

export type PrayerRowSheetProps = {
  label: string;
  time?: string;
  onClose: () => void;
  prayed?: { value: boolean; onChange: (value: boolean) => void };
  bell?: { prayer: NotifiablePrayer; mode: BellMode; onOpenSettings: () => void };
};

export function PrayerRowSheet({ label, time, onClose, prayed, bell }: PrayerRowSheetProps) {
  const clock = useClock();
  const notificationsEnabled = useSettings((state) => state.notificationsEnabled);
  const setPrayerBell = useSettings((state) => state.setPrayerBell);

  const chooseBell = (next: BellMode) => {
    if (!bell) return;
    if (!notificationsEnabled) {
      onClose();
      bell.onOpenSettings();
      return;
    }
    setPrayerBell(bell.prayer, next);
    Haptics.selectionAsync().catch(() => {});
    track('notification_prayer_toggled', {
      prayer: bell.prayer,
      enabled: next !== 'silent',
      mode: next,
      source: 'home',
    });
  };

  return (
    <Sheet visible onClose={onClose} title={label}>
      <View style={{ gap: spacing.lg }}>
        {time && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <AppText weight="medium" style={{ flex: 1 }}>
              {t('prayer.adhan')}
            </AppText>
            <AppText weight="semibold" tabular>
              {clock(time)}
            </AppText>
          </View>
        )}
        {prayed && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <AppText weight="medium" style={{ flex: 1 }}>
              {t('prayer.prayed')}
            </AppText>
            <Toggle
              value={prayed.value}
              onValueChange={prayed.onChange}
              accessibilityLabel={
                prayed.value
                  ? t('prayer.markedAsPrayed', { label })
                  : t('prayer.notMarked', { label })
              }
            />
          </View>
        )}
        {bell && (
          <View style={{ gap: spacing.sm }}>
            <AppText weight="medium">{t('prayer.notification')}</AppText>
            <SegmentedControl
              value={bell.mode}
              options={[
                { value: 'adhan', label: t('prayer.adhan') },
                { value: 'sound', label: t('prayer.bellModeSound') },
                { value: 'silent', label: t('prayer.bellModeSilent') },
              ]}
              onChange={chooseBell}
            />
          </View>
        )}
      </View>
    </Sheet>
  );
}
