import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { isRTL } from '@/lib/i18n';
import { AppText, Card, mirrored } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import type { HijriDay } from '@/api/types';
import { formatGregorianLong, formatHijri, monthName } from '@/lib/hijri';
import { specialDayTitle } from '@/lib/specialDay';

export type EventCardProps = {
  event: HijriDay;
  onPress?: () => void;
};

export function EventCard({ event, onPress }: EventCardProps) {
  const theme = useTheme();
  const date = new Date(event.gregorian_date);
  const title = specialDayTitle(event.special_date_name ?? '', event.hijri_date);
  const hijri = formatHijri(event.hijri_date, event.hijri_month_text);

  return (
    <Card
      rounded="xl"
      onPress={onPress}
      accessibilityLabel={[title, formatGregorianLong(date), hijri].join(', ')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View
          style={{
            minWidth: 48,
            paddingHorizontal: spacing.xs,
            borderRadius: radius.md,
            backgroundColor: theme.colors.primarySoft,
            paddingVertical: spacing.sm,
            alignItems: 'center',
          }}>
          <AppText size="lg" weight="bold" tone="onPrimarySoft" numberOfLines={1}>
            {date.getDate()}
          </AppText>
          <AppText size="xs" tone="onPrimarySoft" numberOfLines={1}>
            {isRTL() ? monthName(date.getMonth()) : monthName(date.getMonth()).slice(0, 3)}
          </AppText>
        </View>
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <AppText size="sm" weight="semibold" numberOfLines={2}>
            {title}
          </AppText>
          <AppText size="xs" tone="textMuted">
            {hijri}
          </AppText>
        </View>
        {onPress && <Icon name="caret-right" size={18} color={theme.colors.textMuted} style={mirrored} />}
      </View>
    </Card>
  );
}
