import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Divider, ListRow, Screen } from '@/components/ui';
import { asrMethodLabel } from '@/lib/asrMethods';
import { t } from '@/lib/i18n';
import { MADHHABS, asrMethodForMadhhab, type Madhhab } from '@/lib/madhhab';
import { track } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export default function MadhhabScreen() {
  const theme = useTheme();
  const madhhab = useSettings((state) => state.madhhab);
  const setMadhhab = useSettings((state) => state.setMadhhab);

  const select = (value: Madhhab) => {
    setMadhhab(value);
    track('madhhab_changed', { madhhab: value });
  };

  return (
    <Screen scroll edges={[]}>
      <Card padding="sm" rounded="xl" style={{ marginTop: spacing.lg }}>
        {MADHHABS.map((value, index) => (
          <View key={value}>
            {index > 0 && <Divider />}
            <ListRow
              title={t(`settings.madhhabs.${value}`)}
              subtitle={`${t('prayer.prayerLabels.asr')}: ${asrMethodLabel(asrMethodForMadhhab(value))}`}
              trailing={
                value === madhhab ? (
                  <Icon name="check" size={22} color={theme.colors.primary} />
                ) : undefined
              }
              onPress={() => select(value)}
              style={{ paddingHorizontal: spacing.md }}
            />
          </View>
        ))}
      </Card>
    </Screen>
  );
}
