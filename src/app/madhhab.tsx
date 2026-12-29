import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Divider, ListRow, Screen } from '@/components/ui';
import { useMosqueAsrOverride } from '@/hooks/useEffectiveAsrMethod';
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

  const asrOverride = useMosqueAsrOverride();

  const select = (value: Madhhab | null) => {
    setMadhhab(value);
    track('madhhab_changed', { madhhab: value ?? 'none' });
  };

  return (
    <Screen scroll edges={[]}>
      <Card padding="sm" rounded="xl" style={{ marginTop: spacing.lg }}>
        <ListRow
          title={t('settings.madhhabNotChosen')}
          trailing={
            madhhab == null ? <Icon name="check" size={22} color={theme.colors.primary} /> : undefined
          }
          onPress={() => select(null)}
          style={{ paddingHorizontal: spacing.md }}
        />
        {MADHHABS.map((value) => (
          <View key={value}>
            <Divider />
            <ListRow
              title={t(`settings.madhhabs.${value}`)}
              subtitle={
                asrOverride
                  ? undefined
                  : `${t('prayer.prayerLabels.asr')}: ${asrMethodLabel(asrMethodForMadhhab(value))}`
              }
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
