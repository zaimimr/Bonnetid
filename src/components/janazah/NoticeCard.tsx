import { Linking, Share, View } from 'react-native';
import { PostHogMaskView } from 'posthog-react-native';
import type { DeathNotice } from '@/api/types';
import { Icon, type IconName } from '@/components/icons';
import { AppText, Badge, Button, Card, InlineLink } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import {
  deathNoticeShareText,
  janazahWhen,
  lifeYears,
  phoneHref,
  phoneLabel,
} from '@/lib/deathNotices';
import { formatGregorianLong, formatGregorianShort } from '@/lib/hijri';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const DAY_BADGES = [t('janazah.today'), t('janazah.tomorrow')];

export type NoticePlace = { place: string | null; mosque: string | null };

function Detail({ icon, text, strong = false }: { icon: IconName; text: string; strong?: boolean }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <Icon name={icon} size={18} color={theme.colors.textMuted} style={{ marginTop: spacing.xxs }} />
      <AppText weight={strong ? 'semibold' : 'regular'} style={{ flex: 1 }}>
        {text}
      </AppText>
    </View>
  );
}

function joined(parts: (string | null)[]): string | null {
  const given = parts.filter((part) => part !== null);
  return given.length > 0 ? given.join(' · ') : null;
}

export function NoticeCard({
  notice,
  dayOffset,
  place,
  mosque,
}: { notice: DeathNotice; dayOffset: number | null } & NoticePlace) {
  const clock = useClock();
  const when = janazahWhen(notice.janazah_at);
  const whenText = when
    ? `${formatGregorianLong(new Date(when.year, when.monthIndex, when.day))} · ${clock(when.time)}`
    : null;
  const years = lifeYears(notice);
  const where = joined([place, notice.city]);
  const source = notice.source ? t('janazah.source', { source: notice.source }) : null;
  const badge = dayOffset != null ? DAY_BADGES[dayOffset] : undefined;
  const phone = phoneHref(notice.contact_phone);

  const share = () => {
    const message = deathNoticeShareText([
      `${t('more.deathNotices.title')}: ${notice.name}${years ? ` (${years})` : ''}`,
      whenText,
      where,
      mosque,
      source,
    ]);
    Share.share({ message }).catch(() => {});
  };

  return (
    <PostHogMaskView>
      <Card rounded="xl" style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
          <View style={{ flex: 1, gap: spacing.xxs }}>
            <AppText size="xl" weight="bold">
              {notice.name}
            </AppText>
            {years ? (
              <AppText tone="textSecondary">{years}</AppText>
            ) : (
              notice.age != null && (
                <AppText tone="textSecondary">{t('janazah.age', { age: notice.age })}</AppText>
              )
            )}
          </View>
          {badge && <Badge label={badge} />}
        </View>

        <View style={{ gap: spacing.xs }}>
          <Detail icon="calendar-blank" text={whenText ?? t('janazah.timeNotSet')} strong />
          {where && <Detail icon="map-pin" text={where} />}
          {mosque && <Detail icon="mosque" text={mosque} />}
        </View>

        {notice.message && <AppText>{notice.message}</AppText>}

        {notice.burial_place && (
          <View style={{ gap: spacing.xxs }}>
            <AppText size="sm" tone="textSecondary">
              {t('janazah.burial')}
            </AppText>
            <AppText>{notice.burial_place}</AppText>
          </View>
        )}

        {(notice.contact_name || notice.contact_phone) && (
          <View style={{ gap: spacing.xxs }}>
            <AppText size="sm" tone="textSecondary">
              {t('janazah.contact')}
            </AppText>
            {notice.contact_name && <AppText>{notice.contact_name}</AppText>}
            {notice.contact_phone &&
              (phone ? (
                <InlineLink
                  label={phoneLabel(notice.contact_phone)}
                  icon="phone"
                  onPress={() => Linking.openURL(phone).catch(() => {})}
                />
              ) : (
                <AppText>{phoneLabel(notice.contact_phone)}</AppText>
              ))}
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <AppText size="sm" tone="textMuted" style={{ flex: 1 }}>
            {source ?? ''}
          </AppText>
          <Button label={t('janazah.share')} variant="ghost" size="sm" onPress={share} />
        </View>
      </Card>
    </PostHogMaskView>
  );
}

export function PastNoticeRow({ notice }: { notice: DeathNotice }) {
  const when = janazahWhen(notice.janazah_at);
  const years = lifeYears(notice);
  return (
    <PostHogMaskView>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.sm,
        }}>
        <AppText tone="textMuted" numberOfLines={1} style={{ flex: 1 }}>
          {years ? `${notice.name} · ${years}` : notice.name}
        </AppText>
        {when && (
          <AppText size="sm" tone="textMuted">
            {formatGregorianShort(new Date(when.year, when.monthIndex, when.day))}
          </AppText>
        )}
      </View>
    </PostHogMaskView>
  );
}
