import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { useTheme } from '@/theme';
import { radius } from '@/theme/tokens';

export const STATUS_MARK_SIZE = 28;
const RING_WIDTH = 2;

export type PrayerCheckProps = {
  marked: boolean;
  size?: number;
  muted?: boolean;
};

export function PrayerCheck({ marked, size = STATUS_MARK_SIZE, muted = false }: PrayerCheckProps) {
  const theme = useTheme();

  if (marked) {
    return <Icon name="check-circle" weight="fill" size={size} color={theme.colors.primary} />;
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        padding: size / 12,
      }}>
      <View
        style={{
          flex: 1,
          borderRadius: radius.full,
          borderWidth: RING_WIDTH,
          borderStyle: muted ? 'dashed' : 'solid',
          borderColor: muted ? theme.colors.border : theme.colors.borderStrong,
        }}
      />
    </View>
  );
}
