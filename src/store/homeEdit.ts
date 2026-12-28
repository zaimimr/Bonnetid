import { create } from 'zustand';
import { customizationChanges, type Customization } from '@/lib/customization';
import { track } from '@/lib/telemetry';
import { useSettings } from '@/store/settings';

export type HomeEditSource = 'link' | 'long_press' | 'tab_long_press' | 'settings' | 'explore';

type HomeEditState = {
  editing: boolean;
  opened: { at: number; before: Customization } | null;
  open: (source: HomeEditSource) => void;
  close: () => void;
};

function currentCustomization(): Customization {
  const { homeLayout, shortcuts, tabSlots } = useSettings.getState();
  return { homeLayout, shortcuts, tabSlots };
}

export const useHomeEdit = create<HomeEditState>((set, get) => ({
  editing: false,
  opened: null,
  open: (source) => {
    if (get().editing) return;
    set({ editing: true, opened: { at: Date.now(), before: currentCustomization() } });
    track('customize_opened', { source });
  },
  close: () => {
    const { editing, opened } = get();
    if (!editing) return;
    set({ editing: false, opened: null });
    if (!opened) return;
    const changes = customizationChanges(opened.before, currentCustomization());
    track('customize_closed', {
      changed: changes.any,
      home_changed: changes.home,
      shortcuts_changed: changes.shortcuts,
      tabs_changed: changes.tabs,
      seconds: Math.round((Date.now() - opened.at) / 1000),
    });
  },
}));
