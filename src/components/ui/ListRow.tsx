import { createContext, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText } from './AppText';
import { mirrored } from './rtl';
import { useFontScale } from '@/hooks/useFontScale';
import { useTheme } from '@/theme';
import { hitSlop, opacity, spacing } from '@/theme/tokens';

export const RowLabelContext = createContext<string | undefined>(undefined);

export type ListRowProps = {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  chevron = false,
  style,
}: ListRowProps) {
  const theme = useTheme();
  const { isStacked } = useFontScale();
  const maxLines = isStacked ? undefined : 2;

  const content = (
    <RowLabelContext.Provider value={title}>
      {leading && <View style={{ marginEnd: spacing.md }}>{leading}</View>}
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <AppText weight="medium" numberOfLines={maxLines}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText size="sm" tone="textMuted" numberOfLines={maxLines}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing && (
        <View style={{ marginStart: spacing.md, flexShrink: 1, alignItems: 'flex-end' }}>
          {trailing}
        </View>
      )}
      {chevron && (
        <Icon
          name="caret-right"
          size={18}
          color={theme.colors.textMuted}
          style={[{ marginStart: spacing.sm }, mirrored]}
        />
      )}
    </RowLabelContext.Provider>
  );

  const rowStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    minHeight: 44,
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        hitSlop={hitSlop}
        accessibilityRole="button"
        style={({ pressed }) => [rowStyle, pressed && { opacity: opacity.pressed }, style]}>
        {content}
      </Pressable>
    );
  }

  return <View style={[rowStyle, style]}>{content}</View>;
}
