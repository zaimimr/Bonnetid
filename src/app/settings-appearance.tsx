import { useRouter } from 'expo-router';
import { Card, ListRow, SegmentedControl } from '@/components/ui';
import { Field, ROW, SettingsPage } from '@/components/settings/shared';
import { useOptInFeature } from '@/hooks/useFeature';
import { track } from '@/lib/telemetry';
import { useHomeEdit } from '@/store/homeEdit';
import { useSettings } from '@/store/settings';
import { t } from '@/lib/i18n';

export default function AppearanceSettingsScreen() {
  const router = useRouter();
  const openEditor = useHomeEdit((state) => state.open);
  const themePreference = useSettings((state) => state.themePreference);
  const setThemePreference = useSettings((state) => state.setThemePreference);
  const clockFormat = useSettings((state) => state.clockFormat);
  const setClockFormat = useSettings((state) => state.setClockFormat);
  const clockSetting = useOptInFeature('clock-12h');

  return (
    <SettingsPage>
      <Card padding="sm" rounded="xl">
        <Field label={t('settings.theme')}>
          <SegmentedControl
            value={themePreference}
            onChange={(preference) => {
              setThemePreference(preference);
              track('theme_changed', { theme: preference });
            }}
            options={[
              { value: 'system', label: t('settings.system') },
              { value: 'light', label: t('settings.light') },
              { value: 'dark', label: t('settings.dark') },
            ]}
          />
        </Field>
        {clockSetting && (
          <Field label={t('settings.clock')}>
            <SegmentedControl
              value={clockFormat}
              onChange={setClockFormat}
              options={[
                { value: 'auto', label: t('settings.clockAuto') },
                { value: '24', label: t('settings.clock24') },
                { value: '12', label: t('settings.clock12') },
              ]}
            />
          </Field>
        )}
      </Card>
      <Card padding="sm" rounded="xl">
        <ListRow
          title={t('customize.customize')}
          chevron
          onPress={() => {
            openEditor('settings');
            router.navigate('/');
          }}
          style={ROW}
        />
      </Card>
    </SettingsPage>
  );
}
