import { useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { ArabicText } from '@/components/duas/ArabicText';
import { AgenciesTab } from '@/components/janazah/AgenciesTab';
import { NoticesTab } from '@/components/janazah/NoticesTab';
import { PrayerGuide } from '@/components/janazah/PrayerGuide';
import { AppText, Screen, SegmentedControl } from '@/components/ui';
import { useOptInFeature } from '@/hooks/useFeature';
import { useRefresh } from '@/hooks/useRefresh';
import { t } from '@/lib/i18n';
import { spacing } from '@/theme/tokens';

const ISTIRJA = 'إِنَّا لِلَّٰهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ';

type Tab = 'notices' | 'agencies' | 'prayer';

const TABS: { value: Tab; label: string }[] = [
  { value: 'notices', label: t('janazah.tabs.notices') },
  { value: 'agencies', label: t('janazah.tabs.agencies') },
  { value: 'prayer', label: t('janazah.tabs.prayer') },
];

function Janazah() {
  const [tab, setTab] = useState<Tab>('notices');
  const { refreshing, onRefresh } = useRefresh();

  return (
    <Screen scroll edges={[]} refreshing={refreshing} onRefresh={onRefresh}>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg }}>
        <View>
          <ArabicText>{ISTIRJA}</ArabicText>
          <AppText size="sm" tone="textSecondary" align="center">
            {t('janazah.verse')}
          </AppText>
        </View>
        <SegmentedControl value={tab} options={TABS} onChange={setTab} />
        {tab === 'notices' && <NoticesTab />}
        {tab === 'agencies' && <AgenciesTab />}
        {tab === 'prayer' && <PrayerGuide />}
      </View>
    </Screen>
  );
}

export default function DeathNoticesScreen() {
  const enabled = useOptInFeature('death-notices');
  if (!enabled) return <Redirect href="/" />;
  return <Janazah />;
}
