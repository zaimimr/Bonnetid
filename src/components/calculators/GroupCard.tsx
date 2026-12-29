import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText, Card, Sheet } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { hitSlop, opacity, spacing } from '@/theme/tokens';

const HEADER_HEIGHT = 44;
const HELP_ICON_SIZE = 22;

export function GroupCard({
  title,
  help,
  children,
}: {
  title: string;
  help?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <Card padding="sm" rounded="xl">
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          minHeight: HEADER_HEIGHT,
          paddingHorizontal: spacing.md,
        }}>
        <AppText weight="semibold" style={{ flex: 1 }}>
          {title}
        </AppText>
        {help ? (
          <Pressable
            onPress={() => setHelpOpen(true)}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel={t('zakat.help', { group: title })}
            style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : 1 })}>
            <Icon name="info" size={HELP_ICON_SIZE} color={theme.colors.primary} />
          </Pressable>
        ) : null}
      </View>
      {children}
      {help ? (
        <Sheet visible={helpOpen} onClose={() => setHelpOpen(false)} title={title}>
          <AppText tone="textSecondary">{help}</AppText>
        </Sheet>
      ) : null}
    </Card>
  );
}

export function ValueRow({ label, value, padded = false }: { label: string; value: string; padded?: boolean }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        columnGap: spacing.md,
        paddingHorizontal: padded ? spacing.md : 0,
        paddingVertical: padded ? spacing.sm : 0,
      }}>
      <AppText tone="textSecondary">{label}</AppText>
      <AppText weight="semibold" tabular>
        {value}
      </AppText>
    </View>
  );
}
