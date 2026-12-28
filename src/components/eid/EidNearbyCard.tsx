import { Fragment } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useClock } from '@/hooks/useClock';
import { t } from '@/lib/i18n';
import type { Mosque } from '@/api/types';
import { Card, Divider, ListRow, SectionHeader } from '@/components/ui';

export function EidNearbyCard({ mosques }: { mosques: Mosque[] }) {
  const router = useRouter();
  const clock = useClock();

  if (mosques.length === 0) return null;

  return (
    <View>
      <SectionHeader
        title={t('season.eidPrayerNearby')}
      />
      <Card rounded="xl" padding="sm">
        {mosques.map((mosque, index) => (
          <Fragment key={mosque.org_nr}>
            {index > 0 && <Divider />}
            <ListRow
              title={mosque.name}
              subtitle={mosque.eid_prayers.map((time) => clock(time)).join(' · ')}
              chevron
              onPress={() =>
                router.push({ pathname: '/mosque/[orgNr]', params: { orgNr: mosque.org_nr } })
              }
            />
          </Fragment>
        ))}
      </Card>
    </View>
  );
}
