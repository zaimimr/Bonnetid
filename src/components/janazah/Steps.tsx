import { Fragment } from 'react';
import { View } from 'react-native';
import { AppText, Card, Divider } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const NUMBER_SIZE = 28;

export type Step = { title: string; body: string };

export function Steps({ steps }: { steps: Step[] }) {
  const theme = useTheme();
  return (
    <Card rounded="xl" style={{ gap: spacing.md }}>
      {steps.map((step, index) => (
        <Fragment key={step.title}>
          {index > 0 && <Divider />}
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View
              style={{
                minWidth: NUMBER_SIZE,
                height: NUMBER_SIZE,
                borderRadius: radius.full,
                backgroundColor: theme.colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <AppText size="sm" weight="bold" color={theme.colors.onPrimarySoft} maxFontSizeMultiplier={1.2}>
                {index + 1}
              </AppText>
            </View>
            <View style={{ flex: 1, gap: spacing.xxs }}>
              <AppText weight="semibold">{step.title}</AppText>
              <AppText tone="textSecondary">{step.body}</AppText>
            </View>
          </View>
        </Fragment>
      ))}
    </Card>
  );
}
