import { View } from 'react-native';
import { AppText, Badge, SectionHeader } from '@/components/ui';
import { t } from '@/lib/i18n';
import { spacing } from '@/theme/tokens';
import { Steps } from './Steps';

const FACTS = t('janazah.prayerFacts', { returnObjects: true });
const STEPS = t('janazah.prayerSteps', { returnObjects: true });

export function PrayerGuide() {
  return (
    <View style={{ gap: spacing.md }}>
      <SectionHeader title={t('janazah.prayerTitle')} style={{ marginTop: 0, marginBottom: 0 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {FACTS.map((fact) => (
          <Badge key={fact} label={fact} variant="neutral" />
        ))}
      </View>
      <Steps steps={STEPS} />
      <AppText tone="textSecondary">{t('janazah.prayerNote')}</AppText>
    </View>
  );
}
