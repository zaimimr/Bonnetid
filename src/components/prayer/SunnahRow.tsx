import { Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AppText } from '@/components/ui';
import { PrayerCheck } from '@/components/prayer/PrayerStatusControl';
import { t } from '@/lib/i18n';
import { SUNNAH_KINDS, sunnahMarked, type SunnahKind } from '@/lib/sunnahLog';
import { useSunnahLog } from '@/store/sunnahLog';
import { useTheme } from '@/theme';
import { opacity, radius, spacing } from '@/theme/tokens';

const CHIP_MARK_SIZE = 20;

function labelOf(kind: SunnahKind): string {
  switch (kind) {
    case 'fajrSunnah':
      return t('tracker.sunnahFajr');
    case 'duha':
      return t('tracker.sunnahDuha');
    case 'witr':
      return t('tracker.sunnahWitr');
    case 'tahajjud':
      return t('tracker.sunnahTahajjud');
  }
}

export function SunnahRow({ isoDate }: { isoDate: string }) {
  const theme = useTheme();
  const days = useSunnahLog((state) => state.days);
  const toggle = useSunnahLog((state) => state.toggle);

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
      }}>
      {SUNNAH_KINDS.map((kind) => {
        const marked = sunnahMarked(days, isoDate, kind);
        const label = labelOf(kind);
        return (
          <Pressable
            key={kind}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              toggle(isoDate, kind);
            }}
            accessibilityRole="checkbox"
            accessibilityLabel={label}
            accessibilityState={{ checked: marked }}
            style={({ pressed }) => [
              {
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                paddingStart: spacing.md,
                paddingEnd: spacing.lg,
                borderRadius: radius.full,
                borderWidth: 1,
                borderColor: marked ? theme.colors.primary : theme.colors.border,
                backgroundColor: marked ? theme.colors.primarySoft : theme.colors.surface,
              },
              pressed && { opacity: opacity.pressed },
            ]}>
            <PrayerCheck marked={marked} size={CHIP_MARK_SIZE} />
            <AppText
              size="sm"
              weight={marked ? 'semibold' : 'medium'}
              tone={marked ? 'textPrimary' : 'textSecondary'}
              maxFontSizeMultiplier={1.4}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
