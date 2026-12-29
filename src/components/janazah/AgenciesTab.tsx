import { Fragment } from 'react';
import { Linking, View } from 'react-native';
import { useFuneralAgencies } from '@/api/queries';
import type { FuneralAgency } from '@/api/types';
import { Icon } from '@/components/icons';
import { AppText, Card, Divider, InlineLink, ListRow, SectionHeader, Skeleton } from '@/components/ui';
import { phoneHref, phoneLabel } from '@/lib/deathNotices';
import { websiteLabel } from '@/lib/funeralAgencies';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import { Steps } from './Steps';

const DEATH_STEPS = t('janazah.deathSteps', { returnObjects: true });
const ROW = { paddingHorizontal: spacing.sm };

function open(url: string) {
  Linking.openURL(url).catch(() => {});
}

function AgencyRow({ agency }: { agency: FuneralAgency }) {
  const theme = useTheme();
  const call = phoneHref(agency.phone);
  const { website } = agency;
  const details = [agency.city, agency.phone ? phoneLabel(agency.phone) : null].filter((part) => part !== null);

  return (
    <View style={ROW}>
      <ListRow
        title={agency.name}
        subtitle={details.join(' · ')}
        leading={call ? <Icon name="phone" size={20} color={theme.colors.primary} /> : undefined}
        onPress={call ? () => open(call) : undefined}
      />
      {website && (
        <View style={{ marginTop: -spacing.sm }}>
          <InlineLink label={websiteLabel(website)} icon="globe" onPress={() => open(website)} />
        </View>
      )}
    </View>
  );
}

export function AgenciesTab() {
  const agencies = useFuneralAgencies({ enabled: true });
  const list = agencies.data ?? [];

  return (
    <View style={{ gap: spacing.md }}>
      <SectionHeader title={t('janazah.whenSomeoneDies')} style={{ marginTop: 0, marginBottom: 0 }} />
      <Steps steps={DEATH_STEPS} />
      <SectionHeader title={t('janazah.agencies')} style={{ marginTop: spacing.md, marginBottom: 0 }} />
      {agencies.isPending ? (
        <Skeleton height={120} rounded="lg" />
      ) : list.length === 0 ? (
        <AppText tone="textSecondary">{t('janazah.noAgencies')}</AppText>
      ) : (
        <Card padding="sm" rounded="xl">
          {list.map((agency, index) => (
            <Fragment key={agency.id}>
              {index > 0 && <Divider />}
              <AgencyRow agency={agency} />
            </Fragment>
          ))}
        </Card>
      )}
    </View>
  );
}
