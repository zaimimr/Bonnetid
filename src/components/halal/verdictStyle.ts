import type { IconName } from '@/components/icons';
import type { Theme } from '@/theme/theme';
import type { HalalVerdict } from '@/lib/halalVerdict';

export type VerdictStyle = {
  tint: string;
  surface: string;
  onSurface: string;
  icon: IconName;
};

export function verdictStyle(theme: Theme, verdict: HalalVerdict): VerdictStyle {
  if (verdict === 'avoid') {
    return {
      tint: theme.colors.verdictAvoid,
      surface: theme.colors.verdictAvoidSurface,
      onSurface: theme.colors.onVerdictAvoidSurface,
      icon: 'x-circle',
    };
  }
  if (verdict === 'clear') {
    return {
      tint: theme.colors.verdictClear,
      surface: theme.colors.verdictClearSurface,
      onSurface: theme.colors.onVerdictClearSurface,
      icon: 'check-circle',
    };
  }
  return {
    tint: theme.colors.verdictUncertain,
    surface: theme.colors.verdictUncertainSurface,
    onSurface: theme.colors.onVerdictUncertainSurface,
    icon: 'warning-circle',
  };
}
