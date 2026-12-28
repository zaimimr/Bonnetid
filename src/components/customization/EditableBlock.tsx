import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Sortable from 'react-native-sortables';
import { Icon, type IconName } from '@/components/icons';
import { AppText, Card } from '@/components/ui';
import { useTheme } from '@/theme';
import { opacity, spacing } from '@/theme/tokens';
import { t } from '@/lib/i18n';

export function EditableBlock({
  label,
  icon,
  onRemove,
  onMoveUp,
  onMoveDown,
  interactive = false,
  children,
}: {
  label: string;
  icon: IconName;
  onRemove?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  interactive?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const [empty, setEmpty] = useState(false);
  const moves = [
    { name: 'moveUp', label: t('customize.moveUp'), icon: 'caret-up' as const, onPress: onMoveUp },
    { name: 'moveDown', label: t('customize.moveDown'), icon: 'caret-down' as const, onPress: onMoveDown },
  ];

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm }}>
      {onRemove && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('customize.remove')}: ${label}`}
          hitSlop={10}
          onPress={onRemove}>
          <Icon name="minus-circle" size={24} color={theme.colors.danger} weight="fill" />
        </Pressable>
      )}
      <AppText
        size="sm"
        weight="semibold"
        tone="textSecondary"
        numberOfLines={1}
        style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
        {label}
      </AppText>
      {moves.map((move) => (
        <Pressable
          key={move.name}
          accessibilityRole="button"
          accessibilityLabel={`${move.label}: ${label}`}
          accessibilityState={{ disabled: !move.onPress }}
          disabled={!move.onPress}
          hitSlop={6}
          onPress={move.onPress}
          style={{ padding: spacing.xs, opacity: move.onPress ? 1 : opacity.disabled }}>
          <Icon name={move.icon} size={24} color={theme.colors.textPrimary} />
        </Pressable>
      ))}
      <View
        accessible
        accessibilityLabel={`${t('customize.drag')}: ${label}`}
        accessibilityActions={moves.filter((move) => move.onPress).map(({ name, label: text }) => ({ name, label: text }))}
        onAccessibilityAction={(event) =>
          moves.find((move) => move.name === event.nativeEvent.actionName)?.onPress?.()
        }
        style={{ padding: spacing.xs }}>
        <Icon name="dots-six-vertical" size={24} color={theme.colors.textMuted} />
      </View>
    </View>
  );

  const content = (
    <>
      <View
        pointerEvents={interactive ? 'auto' : 'none'}
        onLayout={(event) => setEmpty(event.nativeEvent.layout.height === 0)}
        style={{ gap: spacing.lg }}>
        {children}
      </View>
      {empty && (
        <Card
          rounded="xl"
          padding="md"
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Icon name={icon} size={24} color={theme.colors.primary} />
          <AppText size="sm" tone="textMuted" style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
            {t('customize.showsWhenRelevant')}
          </AppText>
        </Card>
      )}
    </>
  );

  return interactive ? (
    <View>
      <Sortable.Handle>{header}</Sortable.Handle>
      {content}
    </View>
  ) : (
    <Sortable.Handle>
      {header}
      {content}
    </Sortable.Handle>
  );
}
