import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { isRTL, language } from '@/lib/i18n';
import { useTheme } from '@/theme';
import {
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  type FontSizeToken,
  type FontWeightToken,
} from '@/theme/tokens';
import type { ThemeColors } from '@/theme/theme';

export type TextTone = keyof Pick<
  ThemeColors,
  | 'textPrimary'
  | 'textSecondary'
  | 'textMuted'
  | 'textInverse'
  | 'primary'
  | 'accent'
  | 'danger'
  | 'success'
  | 'notice'
  | 'onPrimary'
  | 'onPrimarySoft'
  | 'onNoticeSoft'
>;

export type AppTextProps = TextProps & {
  size?: FontSizeToken;
  weight?: FontWeightToken;
  tone?: TextTone;
  color?: string;
  align?: TextStyle['textAlign'];
  heading?: boolean;
  tabular?: boolean;
};

const maxFontScale: Record<FontSizeToken, number> = {
  xs: 1.8,
  sm: 1.8,
  md: 1.7,
  lg: 1.6,
  xl: 1.5,
  xxl: 1.4,
  display: 1.3,
};

const RIGHT_TO_LEFT_MARK = '\u200F';
const NARROW_NO_BREAK_SPACE = '\u202F';
const NASTALIQ_OVERHANG = 14;
const ARABIC_SCRIPT = /[\u0600-\u06FF]/;

function overhangStyle(style: TextProps['style']): TextStyle | null {
  if (language() !== 'ur') return null;
  const { marginTop } = StyleSheet.flatten(style) ?? {};
  return {
    paddingTop: NASTALIQ_OVERHANG,
    marginTop: (typeof marginTop === 'number' ? marginTop : 0) - NASTALIQ_OVERHANG,
  };
}

function needsRightToLeft(children: ReactNode): boolean {
  return isRTL() && ARABIC_SCRIPT.test([children].flat().filter((child) => typeof child === 'string').join(''));
}

export function AppText({
  size = 'md',
  weight = 'regular',
  tone = 'textPrimary',
  color,
  align,
  heading = false,
  tabular = false,
  maxFontSizeMultiplier,
  style,
  children,
  ...rest
}: AppTextProps) {
  const theme = useTheme();

  const rightToLeft = needsRightToLeft(children);
  const nastaliq = rightToLeft && language() === 'ur';
  const cap = maxFontSizeMultiplier ?? maxFontScale[size];

  const computed: TextStyle = {
    fontSize: fontSize[size],
    fontWeight: fontWeight[weight],
    color: color ?? theme.colors[tone],
    textAlign: align,
    writingDirection: rightToLeft ? 'rtl' : 'auto',
    lineHeight: fontSize[size] * (heading && !nastaliq ? lineHeight.tight : lineHeight.normal),
    fontFamily: heading ? fontFamily.heading : fontFamily.body,
    fontVariant: tabular ? ['tabular-nums'] : [],
  };

  return (
    <Text
      {...rest}
      maxFontSizeMultiplier={cap}
      style={[computed, style, rest.adjustsFontSizeToFit ? null : overhangStyle(style)]}>
      {rightToLeft && Platform.OS === 'android' ? RIGHT_TO_LEFT_MARK : null}
      {children}
      {rightToLeft && Platform.OS === 'android' ? NARROW_NO_BREAK_SPACE : null}
    </Text>
  );
}
