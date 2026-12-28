import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from '@/components/ui';
import { t } from '@/lib/i18n';
import { SUNNAH_KINDS, sunnahMarked, type SunnahKind } from '@/lib/sunnahLog';
import { useSunnahLog } from '@/store/sunnahLog';
import { useTheme } from '@/theme';
import { opacity, radius, spacing } from '@/theme/tokens';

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
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
      }}>
      {SUNNAH_KINDS.map((kind) => {
        const marked = sunnahMarked(days, isoDate, kind);
        const label = labelOf(kind);
        return (
          <Pressable
            key={kind}
            onPress={() => toggle(isoDate, kind)}
            accessibilityRole="checkbox"
            accessibilityLabel={label}
            accessibilityState={{ checked: marked }}
            style={({ pressed }) => [
              {
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.xs,
                paddingHorizontal: spacing.md,
                borderRadius: radius.full,
                backgroundColor: marked ? theme.colors.primarySoft : theme.colors.surfaceSunken,
              },
              pressed && { opacity: opacity.pressed },
            ]}>
            {marked && <Icon name="check" size={14} color={theme.colors.onPrimarySoft} />}
            <AppText
              size="sm"
              weight="medium"
              tone={marked ? 'onPrimarySoft' : 'textSecondary'}
              maxFontSizeMultiplier={1.4}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
