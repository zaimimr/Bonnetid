import { useWindowDimensions, View } from 'react-native';
import { AppText, TextField } from '@/components/ui';
import { useFontScale } from '@/hooks/useFontScale';
import { sanitizeAmount } from '@/lib/zakat';
import { spacing } from '@/theme/tokens';

const FIELD_WIDTH = 140;
const NARROW_WIDTH = 360;

export function AmountRow({
  label,
  value,
  decimals = false,
  onChange,
}: {
  label: string;
  value: string;
  decimals?: boolean;
  onChange: (value: string) => void;
}) {
  const { isStacked } = useFontScale();
  const { width } = useWindowDimensions();
  const stacked = isStacked || width < NARROW_WIDTH;
  return (
    <View
      style={{
        flexDirection: stacked ? 'column' : 'row',
        alignItems: stacked ? 'stretch' : 'center',
        gap: stacked ? spacing.xs : spacing.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
      }}>
      <AppText style={stacked ? undefined : { flex: 1 }}>{label}</AppText>
      <View style={stacked ? undefined : { width: FIELD_WIDTH }}>
        <TextField
          value={value}
          onChangeText={(text) => onChange(sanitizeAmount(text, decimals))}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          placeholder="0"
          accessibilityLabel={label}
        />
      </View>
    </View>
  );
}
