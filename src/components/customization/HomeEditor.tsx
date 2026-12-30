import { useState, type ReactNode } from 'react';
import { Alert, View } from 'react-native';
import type { AnimatedRef } from 'react-native-reanimated';
import Sortable from 'react-native-sortables';
import { Icon } from '@/components/icons';
import { AppText, Button, Divider, IconTile, ListRow, Sheet, Toggle } from '@/components/ui';
import { EditableBlock } from '@/components/customization/EditableBlock';
import { HOME_BLOCKS } from '@/components/customization/features';
import {
  addHomeBlock,
  customizationChanges,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_HOME_LAYOUT,
  DEFAULT_SHORTCUTS,
  DEFAULT_TAB_SLOTS,
  HOME_BLOCK_IDS,
  keepAfterPrayerBelow,
  LOCKED_HOME_BLOCKS,
  moveHomeBlock,
  orderHomeBlocks,
  setHomeBlockVisible,
  shownHomeBlocks,
  type HomeBlock,
  type HomeBlockId,
} from '@/lib/customization';
import { track } from '@/lib/telemetry';
import { useHomeEdit } from '@/store/homeEdit';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import { t } from '@/lib/i18n';

type LayoutMethod = 'drag' | 'arrows' | 'remove' | 'toggle' | 'reset';

function useSaveHomeLayout() {
  const setHomeLayout = useSettings((state) => state.setHomeLayout);
  return (next: HomeBlock[], method: LayoutMethod) => {
    setHomeLayout(next);
    track('home_layout_changed', {
      blocks: next.filter((block) => block.visible).map((block) => block.id).join(','),
      method,
    });
  };
}

export function HomeEditor({
  blocks,
  scrollRef,
}: {
  blocks: Record<HomeBlockId, ReactNode>;
  scrollRef: AnimatedRef<any>;
}) {
  const homeLayout = useSettings((state) => state.homeLayout);
  const shortcuts = useSettings((state) => state.shortcuts);
  const tabSlots = useSettings((state) => state.tabSlots);
  const setShortcuts = useSettings((state) => state.setShortcuts);
  const setTabSlots = useSettings((state) => state.setTabSlots);
  const save = useSaveHomeLayout();
  const shown = shownHomeBlocks(homeLayout);
  const isDefault = !customizationChanges(DEFAULT_CUSTOMIZATION, { homeLayout, shortcuts, tabSlots }).any;

  const reset = () => {
    save(DEFAULT_HOME_LAYOUT, 'reset');
    setShortcuts(DEFAULT_SHORTCUTS);
    setTabSlots(DEFAULT_TAB_SLOTS);
    track('customize_reset');
  };

  const confirmReset = () =>
    Alert.alert(t('customize.resetConfirm'), undefined, [
      { text: t('customize.cancel'), style: 'cancel' },
      { text: t('customize.resetAction'), style: 'destructive', onPress: reset },
    ]);

  return (
    <View style={{ gap: spacing.lg }}>
      <Sortable.Grid
        columns={1}
        data={shown}
        keyExtractor={(id) => id}
        rowGap={spacing.xl}
        customHandle
        hapticsEnabled
        scrollableRef={scrollRef}
        onDragEnd={({ data }) => save(orderHomeBlocks(homeLayout, keepAfterPrayerBelow(data)), 'drag')}
        renderItem={({ item, index }) => (
          <EditableBlock
            label={HOME_BLOCKS[item].label}
            icon={HOME_BLOCKS[item].icon}
            interactive={item === 'shortcuts'}
            onRemove={
              LOCKED_HOME_BLOCKS.includes(item)
                ? undefined
                : () => save(setHomeBlockVisible(homeLayout, item, false), 'remove')
            }
            onMoveUp={index > 0 ? () => save(moveHomeBlock(homeLayout, item, -1), 'arrows') : undefined}
            onMoveDown={
              index < shown.length - 1 ? () => save(moveHomeBlock(homeLayout, item, 1), 'arrows') : undefined
            }>
            {blocks[item]}
          </EditableBlock>
        )}
      />

      <Button
        label={t('customize.reset')}
        variant="secondary"
        disabled={isDefault}
        onPress={confirmReset}
      />
    </View>
  );
}

export function HomeEditorHeader() {
  const theme = useTheme();
  const homeLayout = useSettings((state) => state.homeLayout);
  const closeEditor = useHomeEdit((state) => state.close);
  const save = useSaveHomeLayout();
  const [choosing, setChoosing] = useState(false);
  const optional = HOME_BLOCK_IDS.filter((id) => !LOCKED_HOME_BLOCKS.includes(id));
  const isShown = (id: HomeBlockId) => homeLayout.some((block) => block.id === id && block.visible);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <AppText size="xl" weight="bold" heading numberOfLines={1} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
        {t('customize.customize')}
      </AppText>
      <Button
        label={t('customize.chooseCards')}
        variant="secondary"
        size="sm"
        onPress={() => setChoosing(true)}
      />
      <Button label={t('customize.done')} size="sm" onPress={closeEditor} />

      <Sheet visible={choosing} onClose={() => setChoosing(false)} title={t('customize.chooseCards')}>
        {optional.map((id, index) => (
          <View key={id}>
            {index > 0 && <Divider />}
            <ListRow
              title={HOME_BLOCKS[id].label}
              leading={
                <IconTile>
                  <Icon name={HOME_BLOCKS[id].icon} size={20} color={theme.colors.primary} />
                </IconTile>
              }
              trailing={
                <Toggle
                  value={isShown(id)}
                  accessibilityLabel={HOME_BLOCKS[id].label}
                  onValueChange={(visible) =>
                    save(
                      visible ? addHomeBlock(homeLayout, id) : setHomeBlockVisible(homeLayout, id, false),
                      'toggle',
                    )
                  }
                />
              }
            />
          </View>
        ))}
      </Sheet>
    </View>
  );
}
