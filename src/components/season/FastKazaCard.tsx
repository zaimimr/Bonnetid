import { Pressable, View } from 'react-native';
import { AppText, Button, Card } from '@/components/ui';
import { t } from '@/lib/i18n';
import { MAX_OWED_FASTS } from '@/lib/fastKaza';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { hitSlop, opacity, radius, spacing } from '@/theme/tokens';

const STEP_SIZE = 44;

export function FastKazaCard() {
  const owed = useFastKaza((state) => state.kaza.owed);
  const adjust = useFastKaza((state) => state.adjust);
  const madeUp = useFastKaza((state) => state.madeUp);

  return (
    <Card rounded="xl" padding="lg">
      <AppText size="sm" tone="textMuted" align="center">
        {t('tracker.fastsToMakeUp')}
      </AppText>
      <View
        style={{
          marginTop: spacing.sm,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.md,
        }}>
        <StepButton
          glyph="−"
          accessibilityLabel={t('tracker.oneFewer')}
          disabled={owed <= 0}
          onPress={() => adjust(-1)}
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
          onPress={() => adjust(1)}
        />
      </View>
      <Button
        label={t('tracker.madeUpOne')}
        variant="secondary"
        fullWidth
        disabled={owed <= 0}
        onPress={madeUp}
        style={{ marginTop: spacing.md }}
      />
    </Card>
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
