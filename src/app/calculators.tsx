import { useRouter } from 'expo-router';
import { FeatureGate } from '@/components/FeatureGate';
import { Icon } from '@/components/icons';
import { Card, Divider, ListRow, Screen } from '@/components/ui';
import { useFeature } from '@/hooks/useFeature';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const ROW = { paddingHorizontal: spacing.md } as const;
const ICON_SIZE = 20;

export default function CalculatorsRoute() {
  const router = useRouter();
  const theme = useTheme();
  const zakat = useFeature('zakat');
  const inheritance = useFeature('inheritance');

  if (!zakat && !inheritance) return <FeatureGate flag="zakat">{null}</FeatureGate>;

  return (
    <Screen scroll edges={[]}>
      <Card padding="sm" rounded="xl" style={{ marginTop: spacing.lg }}>
        {zakat ? (
          <ListRow
            title={t('more.zakat')}
            leading={<Icon name="calculator" size={ICON_SIZE} color={theme.colors.primary} />}
            chevron
            onPress={() => router.push('/zakat')}
            style={ROW}
          />
        ) : null}
        {zakat && inheritance ? <Divider /> : null}
        {inheritance ? (
          <ListRow
            title={t('more.inheritance')}
            leading={<Icon name="users-three" size={ICON_SIZE} color={theme.colors.primary} />}
            chevron
            onPress={() => router.push('/inheritance')}
            style={ROW}
          />
        ) : null}
      </Card>
    </Screen>
  );
}
