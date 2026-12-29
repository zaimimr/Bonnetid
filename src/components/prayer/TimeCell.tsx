import { View } from 'react-native';
import { useClock, useClockStyle } from '@/hooks/useClock';
import { isRTL } from '@/lib/i18n';
import { AppText, type TextTone } from '@/components/ui';
import { spacing, type FontSizeToken, type FontWeightToken } from '@/theme/tokens';

const TIME_COLUMN_WIDTH = 64;
const TWELVE_HOUR_COLUMN_WIDTH = 86;

export function useTimeColumnWidth(): number {
  return useClockStyle() === '12' ? TWELVE_HOUR_COLUMN_WIDTH : TIME_COLUMN_WIDTH;
}

export type TimeCellProps = {
  value: string;
  label: string;
  stacked: boolean;
  width?: number;
  size?: FontSizeToken;
  weight?: FontWeightToken;
  tone?: TextTone;
};

export function TimeCell({
  value,
  label,
  stacked,
  width,
  size = 'md',
  weight = 'medium',
  tone = 'textPrimary',
}: TimeCellProps) {
  const clock = useClock();
  if (stacked) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs }}>
        {label ? (
          <AppText size="xs" tone="textMuted">
            {label}
          </AppText>
        ) : null}
        <AppText size={size} weight={weight} tone={tone} tabular>
          {clock(value)}
        </AppText>
      </View>
    );
  }

  const text = (
    <AppText
      size={size}
      weight={weight}
      tone={tone}
      align={isRTL() ? 'left' : 'right'}
      numberOfLines={1}
      tabular>
      {clock(value)}
    </AppText>
  );
  return width ? <View style={{ width, alignItems: 'flex-end' }}>{text}</View> : text;
}

export function TimeColumnLabel({ label, width }: { label: string; width: number }) {
  return (
    <View style={{ width, alignItems: 'flex-end' }}>
      <AppText size="xs" weight="medium" tone="textMuted" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

export function TimeCellRow({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        columnGap: spacing.lg,
        rowGap: spacing.xxs,
      }}>
      {children}
    </View>
  );
}
