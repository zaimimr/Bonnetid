import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { t } from '@/lib/i18n';
import { AppText, Badge, Card, mirrored } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import type { Mosque, MosqueJummah } from '@/api/types';
import { formatDistance } from '@/lib/geo';
import { mosqueCardSubtitle } from '@/lib/mosqueAddress';
import { eidBadgeLabel, type EidPeriod } from '@/lib/hijri';
import { JUMMAH_MISSING_SHORT } from '@/lib/jummahCopy';

export type MosqueCardProps = {
  mosque: Mosque;
  distanceKm?: number;
  eidPeriod?: EidPeriod | null;
  jummah?: MosqueJummah[];
  showMissingJummah?: boolean;
  jummahStale?: boolean;
  jamaatLabel?: string;
  place?: string;
  selected?: boolean;
  accessory?: 'chevron' | 'check' | 'none';
  onPress: () => void;
};

export function MosqueCard({
  mosque,
  distanceKm,
  eidPeriod,
  jummah = [],
  showMissingJummah = false,
  jummahStale = false,
  jamaatLabel,
  place,
  selected,
  accessory = 'chevron',
  onPress,
}: MosqueCardProps) {
  const theme = useTheme();
  const clock = useClock();
  const jummahLabel = jummah
    .slice(0, 2)
    .map((entry) => clock(entry.jummah))
    .join(' · ');
  const eidTimes = eidPeriod && mosque.show_eid ? mosque.eid_prayers : [];
  const missingJummah = showMissingJummah && !jummahLabel;
  const subtitle = mosqueCardSubtitle(mosque.address, place);

  return (
    <Card
      onPress={onPress}
      rounded="xl"
      accessibilityLabel={[
        mosque.name,
        subtitle,
        selected ? t('mosque.myMosque') : null,
        distanceKm != null ? formatDistance(distanceKm) : null,
        jummahLabel ? t('mosque.jumuah2', { jummahLabel }) : null,
        jamaatLabel,
      ]
        .filter(Boolean)
        .join(', ')}>
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <AppText weight="semibold" numberOfLines={2}>
            {mosque.name}
          </AppText>
          {subtitle ? (
            <AppText size="sm" tone="textMuted" numberOfLines={2}>
              {subtitle}
            </AppText>
          ) : null}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              columnGap: spacing.sm,
              rowGap: spacing.xs,
              marginTop: spacing.xxs,
            }}>
            {selected && <Badge label={t('mosque.myMosque')} variant="primary" />}
            {distanceKm != null && <Badge label={formatDistance(distanceKm)} variant="neutral" />}
            {eidPeriod && eidTimes.length > 0 && (
              <Badge label={`${eidBadgeLabel(eidPeriod)} ${eidTimes.map((time) => clock(time)).join(' · ')}`} variant="primary" />
            )}
            {jummahLabel ? <Badge
                label={t('mosque.jumuah2', { jummahLabel })}
                variant={jummahStale ? 'neutral' : 'primary'}
              /> : null}
            {jummahStale && <Badge label={t('mosque.maybeOutdated')} variant="neutral" />}
            {jamaatLabel ? <Badge label={jamaatLabel} variant="primary" /> : null}
          </View>
          {missingJummah ? (
            <AppText size="xs" tone="textMuted" style={{ marginTop: spacing.xxs }}>
              {JUMMAH_MISSING_SHORT}
            </AppText>
          ) : null}
        </View>

        {accessory === 'chevron' && (
          <Icon name="caret-right" size={18} color={theme.colors.textMuted} style={mirrored} />
        )}
        {accessory === 'check' && (
          <Icon name="check-circle" size={22} color={theme.colors.primary} />
        )}
      </View>
    </Card>
  );
}
