import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText, Card } from '@/components/ui';
import type { VerdictFinding } from '@/lib/halalVerdict';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

function MatchChip({ text, tint, surface }: { text: string; tint: string; surface: string }) {
  return (
    <View
      style={{
        backgroundColor: surface,
        borderRadius: radius.sm,
        paddingVertical: spacing.xxs,
        paddingHorizontal: spacing.sm,
      }}>
      <AppText size="xs" weight="semibold" color={tint}>
        {text}
      </AppText>
    </View>
  );
}

export function FindingList({ findings }: { findings: VerdictFinding[] }) {
  const theme = useTheme();

  return (
    <View style={{ gap: spacing.md }}>
      {findings.map((finding) => {
        const avoid = finding.severity === 'avoid';
        const tint = avoid ? theme.colors.onVerdictAvoidSurface : theme.colors.onVerdictUncertainSurface;
        const surface = avoid ? theme.colors.verdictAvoidSurface : theme.colors.verdictUncertainSurface;

        return (
          <Card key={finding.ruleId} rounded="lg" padding="lg">
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Icon name={avoid ? 'x-circle' : 'warning-circle'} size={18} color={tint} />
                <AppText weight="semibold" style={{ flex: 1 }}>
                  {t(`halal.rule.${finding.ruleId}.label`)}
                </AppText>
              </View>

              <AppText size="sm" tone="textSecondary">
                {t(`halal.rule.${finding.ruleId}.reason`)}
              </AppText>

              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: spacing.xs,
                }}>
                <AppText size="xs" tone="textMuted">
                  {t('halal.foundOnPack')}
                </AppText>
                {finding.matched.map((match) => (
                  <MatchChip key={match} text={match} tint={tint} surface={surface} />
                ))}
              </View>
            </View>
          </Card>
        );
      })}
    </View>
  );
}
