import type { AccessibilityActionEvent } from 'react-native';
import { moveSlot, type FeatureId, type MoveOffset } from '@/lib/customization';
import { t } from '@/lib/i18n';

const OFFSETS: Record<string, MoveOffset> = { moveToStart: -1, moveToEnd: 1 };

export function slotMoveActions(slots: FeatureId[], id: FeatureId, save: (next: FeatureId[]) => void) {
  const index = slots.indexOf(id);
  return {
    accessibilityActions: [
      ...(index > 0 ? [{ name: 'moveToStart', label: t('customize.moveToStart') }] : []),
      ...(index < slots.length - 1 ? [{ name: 'moveToEnd', label: t('customize.moveToEnd') }] : []),
    ],
    onAccessibilityAction: (event: AccessibilityActionEvent) => {
      const offset = OFFSETS[event.nativeEvent.actionName];
      if (offset) save(moveSlot(slots, id, offset));
    },
  };
}
