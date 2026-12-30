import { useState } from 'react';
import { Linking, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useIsFocused, useRouter } from 'expo-router';
import { Icon, type IconName } from '@/components/icons';
import { AppText, Badge, Card, Divider, enterUp, ListRow, Screen } from '@/components/ui';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import { FEATURES, useAvailableFeatures } from '@/components/customization/features';
import { useFeature, useOptInFeature } from '@/hooks/useFeature';
import { useSupportThread } from '@/hooks/useSupportThread';
import { FeedbackSheet } from '@/components/feedback/FeedbackSheet';
import { HIJRI_CALENDAR_URL, MOSQUE_ADMIN_URL } from '@/lib/appIdentity';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';

const ROW = { paddingHorizontal: spacing.md } as const;
const COLUMNS = 3;
const LINKS = [
  { id: 'hijri-calendar', icon: 'calendar-blank', title: t('more.hijriCalendar'), url: HIJRI_CALENDAR_URL },
  { id: 'mosque-admin', icon: 'gear-six', title: t('more.mosqueAdmin'), url: MOSQUE_ADMIN_URL },
] as const;

export default function MoreScreen() {
  const router = useRouter();
  const theme = useTheme();
  const available = useAvailableFeatures();
  const halal = useFeature('halal-places');
  const halalScanner = useFeature('halal-scanner');
  const zakat = useFeature('zakat');
  const inheritance = useFeature('inheritance');
  const isFocused = useIsFocused();
  const support = useSupportThread(isFocused);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const deathNotices = useOptInFeature('death-notices');
  const tiles: { key: string; icon: IconName; label: string; onPress: () => void }[] = [
    ...available.map((id) => ({
      key: id,
      icon: FEATURES[id].icon,
      label: FEATURES[id].label,
      onPress: () => {
        track('more_feature_opened', { feature: id });
        router.push(FEATURES[id].href);
      },
    })),
    {
      key: 'fasting',
      icon: 'lantern',
      label: t('tracker.fasting'),
      onPress: () => {
        track('more_feature_opened', { feature: 'fasting' });
        router.push('/fasting');
      },
    },
    ...(halal || halalScanner
      ? [
          {
            key: 'halal',
            icon: 'bowl-steam' as const,
            label: t('halal.halal'),
            onPress: () => {
              track('more_feature_opened', { feature: 'halal' });
              router.push('/halal');
            },
          },
        ]
      : []),
    ...(zakat || inheritance
      ? [
          {
            key: 'calculators',
            icon: 'calculator' as const,
            label: t('more.calculators'),
            onPress: () => router.push('/calculators'),
          },
        ]
      : []),
    {
      key: 'settings',
      icon: 'gear-six',
      label: t('more.settings'),
      onPress: () => router.push('/settings'),
    },
  ];
  const rows = Array.from({ length: Math.ceil(tiles.length / COLUMNS) }, (_, index) =>
    tiles.slice(index * COLUMNS, index * COLUMNS + COLUMNS),
  );

  return (
    <Screen scroll contentStyle={{ flexGrow: 1, paddingBottom: spacing.lg }}>
      <View style={{ marginTop: spacing.lg, marginBottom: spacing.md }}>
        <AppText size="xxl" weight="bold" heading>
          {t('more.more')}
        </AppText>
      </View>

      <View style={{ gap: spacing.sm }}>
        {rows.map((row, rowIndex) => (
          <Animated.View
            key={row[0].key}
            entering={enterUp(rowIndex)}
            style={{ flexDirection: 'row', gap: spacing.sm }}>
            {row.map((tile) => (
              <View key={tile.key} style={{ flex: 1 }}>
                <Card
                  padding="sm"
                  rounded="xl"
                  onPress={tile.onPress}
                  style={{ alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg }}>
                  <Icon name={tile.icon} size={28} color={theme.colors.primary} />
                  <AppText size="sm" weight="medium" align="center" numberOfLines={1}>
                    {tile.label}
                  </AppText>
                </Card>
              </View>
            ))}
            {Array.from({ length: COLUMNS - row.length }, (_, index) => (
              <View key={index} style={{ flex: 1 }} />
            ))}
          </Animated.View>
        ))}
      </View>

      {deathNotices && (
        <Card padding="sm" rounded="xl" style={{ marginTop: spacing.sm }}>
          <ListRow
            title={t('more.deathNotices.title')}
            leading={<Icon name="star-and-crescent" size={20} color={theme.colors.primary} />}
            chevron
            onPress={() => {
              track('more_feature_opened', { feature: 'death-notices' });
              router.push('/death-notices');
            }}
            style={ROW}
          />
        </Card>
      )}

      <View style={{ flexGrow: 1, minHeight: spacing.xl }} />
      <Card padding="sm" rounded="xl">
        <ListRow
          title={t('more.explore')}
          leading={<Icon name="compass" size={20} color={theme.colors.primary} />}
          chevron
          onPress={() => router.push('/explore')}
          style={ROW}
        />
        <Divider />
        <ListRow
          title={t('more.sendFeedback')}
          leading={<Icon name="chat-circle-dots" size={20} color={theme.colors.primary} />}
          trailing={support.unread > 0 ? <Badge label={String(support.unread)} /> : undefined}
          chevron
          onPress={() => setFeedbackOpen(true)}
          style={ROW}
        />
        <Divider />
        <ListRow
          title={t('more.whatSNew')}
          leading={<Icon name="sparkle" size={20} color={theme.colors.primary} />}
          chevron
          onPress={() => router.push('/whats-new')}
          style={ROW}
        />
      </Card>
      <Card padding="sm" rounded="xl" style={{ marginTop: spacing.md }}>
        <AppText
          size="sm"
          weight="semibold"
          tone="textMuted"
          style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xs }}>
          {t('more.links')}
        </AppText>
        {LINKS.map((link, index) => (
          <View key={link.id}>
            {index > 0 && <Divider />}
            <ListRow
              title={link.title}
              leading={<Icon name={link.icon} size={20} color={theme.colors.primary} />}
              trailing={<Icon name="arrow-square-out" size={18} color={theme.colors.textMuted} />}
              onPress={() => {
                track('more_link_opened', { link: link.id });
                Linking.openURL(link.url).catch(() => {});
              }}
              style={ROW}
            />
          </View>
        ))}
      </Card>
      <FeedbackSheet
        visible={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        hasTicket={support.hasTicket}
        unread={support.unread}
      />
    </Screen>
  );
}
