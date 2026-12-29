import { Pressable, View } from 'react-native';
import { AppText, Sheet } from '@/components/ui';
import { MAX_OWED_FASTS } from '@/lib/fastKaza';
import { t } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { hitSlop, opacity, radius, spacing } from '@/theme/tokens';

const STEP_SIZE = 44;

export function OwedFastsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const owed = useFastKaza((state) => state.kaza.owed);
  const setOwed = useFastKaza((state) => state.setOwed);

  return (
    <Sheet visible={visible} onClose={onClose} title={t('tracker.fastsToMakeUp')}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.md,
        }}>
        <StepButton
          glyph="−"
          accessibilityLabel={t('tracker.oneFewer')}
          disabled={owed <= 0}
          onPress={() => setOwed(owed - 1)}
        />
        <AppText
          size="display"
          weight="semibold"
          tabular
          align="center"
          accessibilityLabel={`${t('tracker.fastsToMakeUp')}: ${owed}`}
          style={{ flex: 1 }}>
          {owed}
        </AppText>
        <StepButton
          glyph="+"
          accessibilityLabel={t('tracker.oneMore')}
          disabled={owed >= MAX_OWED_FASTS}
          onPress={() => setOwed(owed + 1)}
        />
      </View>
    </Sheet>
  );
}

function StepButton({
  glyph,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  glyph: string;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          width: STEP_SIZE,
          height: STEP_SIZE,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.surfaceSunken,
          borderWidth: 1,
          borderColor: theme.colors.border,
          opacity: disabled ? opacity.disabled : 1,
        },
        pressed && !disabled && { opacity: opacity.pressed },
      ]}>
      <AppText size="xl" weight="medium" tone="textPrimary" maxFontSizeMultiplier={1.2}>
        {glyph}
      </AppText>
    </Pressable>
  );
}
