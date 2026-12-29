import { Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Icon } from '@/components/icons';
import { t } from '@/lib/i18n';
import { AppText, Badge } from '@/components/ui';
import { useTheme } from '@/theme';
import { opacity, radius, spacing } from '@/theme/tokens';

const COPY = {
  daily: {
    selected: 'mosque.myMosque',
    choose: 'mosque.chooseAsMyMosque2',
    accessibility: 'mosque.chooseAsMyMosque',
  },
  jumuah: {
    selected: 'mosque.myJumuahMosque',
    choose: 'mosque.chooseForJumuah2',
    accessibility: 'mosque.chooseForJumuah',
  },
} as const;

export function MosqueSelectAction({
  mosqueName,
  selected,
  onSelect,
  kind = 'daily',
}: {
  mosqueName: string;
  kind?: 'daily' | 'jumuah';
  selected: boolean;
  onSelect: () => void;
}) {
  const theme = useTheme();
  const copy = COPY[kind];

  if (selected) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <Icon name="check-circle" size={15} color={theme.colors.primary} />
        <Badge label={t(copy.selected)} variant="primary" />
      </View>
    );
  }

  const select = () => {
    Haptics.selectionAsync().catch(() => {});
    onSelect();
  };

  return (
    <Pressable
      onPress={select}
      hitSlop={spacing.sm}
      accessibilityRole="button"
      accessibilityLabel={t(copy.accessibility, { mosqueName })}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          maxWidth: '100%',
          gap: spacing.xs,
          paddingVertical: spacing.xs,
          paddingHorizontal: spacing.md,
          borderRadius: radius.full,
          backgroundColor: theme.colors.primarySoft,
        },
        pressed && { opacity: opacity.pressed },
      ]}>
      <Icon name="plus-circle" size={15} color={theme.colors.onPrimarySoft} />
      <AppText size="sm" weight="semibold" tone="onPrimarySoft" style={{ flexShrink: 1 }}>
        {t(copy.choose)}
      </AppText>
    </Pressable>
  );
}
