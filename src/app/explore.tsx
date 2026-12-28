import { Fragment, useState } from 'react';
import { Icon } from '@/components/icons';
import { AppText, Button, Card, Divider, ListRow, Sheet } from '@/components/ui';
import { useExploreItems, type ExploreItem } from '@/components/explore/useExploreItems';
import { ROW, SettingsPage } from '@/components/settings/shared';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export default function ExploreScreen() {
  const theme = useTheme();
  const items = useExploreItems();
  const [guide, setGuide] = useState<ExploreItem | null>(null);

  const open = (item: ExploreItem) => {
    track('explore_feature_opened', { feature: item.id });
    if (item.open) item.open();
    else setGuide(item);
  };

  return (
    <SettingsPage>
      <Card padding="sm" rounded="xl">
        {items.map((item, index) => {
          const opens = item.open != null || item.steps != null;
          return (
            <Fragment key={item.id}>
              {index > 0 ? <Divider /> : null}
              <ListRow
                title={item.title}
                subtitle={item.body}
                leading={<Icon name={item.icon} size={20} color={theme.colors.primary} />}
                chevron={opens}
                onPress={opens ? () => open(item) : undefined}
                style={ROW}
              />
            </Fragment>
          );
        })}
      </Card>
      <Sheet visible={guide != null} onClose={() => setGuide(null)} title={guide?.title ?? ''}>
        <AppText style={{ marginBottom: spacing.md }}>{guide?.steps}</AppText>
        <Button label={t('common.watchApp.ok')} fullWidth onPress={() => setGuide(null)} />
      </Sheet>
    </SettingsPage>
  );
}
