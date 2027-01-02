import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Mosque } from '@/api/types';
import { DarkMode, Glyph, Qr, T } from './kit';
import { SCREENS, vippsOf } from './screens';
import { screenOptionsOf, useTvSettings } from './settings';
import { brandColors, ink, type Brand } from './theme';
import { FIXED_BOTTOM_HEIGHT, FIXED_SIDE_WIDTH, fixedFieldOf, fixedLayout, isDark, type FixedField, type ScreenId, type TvState } from './tvModel';

const DARK_SCREENS: ScreenId[] = ['taraweeh', 'dua', 'hvile'];

function sideTextSize(text: string): number {
  const longest = Math.max(...text.split(/\s+/).map((word) => word.length));
  return Math.max(24, Math.min(40, Math.floor(540 / longest)));
}

function Field({ field, brand, dark, dim }: { field: FixedField; brand: Brand; dark: boolean; dim: boolean }) {
  const { vipps, text } = field;
  const side = field.position === 'side';
  return (
    <View style={[side ? s.side : s.bottom, dark ? s.dark : s.light]}>
      {vipps ? (
        <View style={side ? s.vippsSide : s.vippsBottom}>
          {side ? <Glyph name="heart" size={56} color={dark ? ink.gold400 : brand.b} /> : null}
          {side ? <T style={[s.title, dark && s.onDark]}>Støtt moskeen</T> : null}
          {vipps.url ? <Qr value={vipps.url} size={side ? 288 : 126} /> : null}
          <View style={side && s.centered}>
            <T style={[s.label, dark && s.labelDark]}>{side ? 'Vipps' : 'Støtt moskeen med Vipps'}</T>
            <T style={[side ? s.number : s.numberBottom, { color: dark ? brand.m : brand.b }]} lines={1}>
              {vipps.number}
            </T>
          </View>
        </View>
      ) : null}
      {vipps && text ? <View style={[side ? s.ruleSide : s.ruleBottom, { backgroundColor: dark ? ink.night700 : ink.line }]} /> : null}
      {text ? (
        <T
          style={[side ? s.textSide : s.textBottom, dark && s.onDark, side && { fontSize: sideTextSize(text), lineHeight: sideTextSize(text) * 1.3 }]}
          lines={side ? 9 : 2}
        >
          {text}
        </T>
      ) : null}
      {dim ? <View style={s.dim} pointerEvents="none" /> : null}
    </View>
  );
}

export function Framed({ screen, now, mosque, state, pauses, night }: { screen: ScreenId; now: Date; mosque: Mosque; state: TvState; pauses: number; night?: boolean }) {
  const settings = useTvSettings();
  const resting = DARK_SCREENS.includes(screen);
  const dark = !resting && (night ?? (settings.night && isDark(state)));
  const brand = useMemo(() => brandColors(settings.brand, dark), [settings.brand, dark]);
  const field = fixedFieldOf(screen, settings, vippsOf(mosque));
  const layout = field ? fixedLayout(field.position) : { width: 1920, height: 1080, scale: 1 };
  const Screen = SCREENS[screen];
  return (
    <View style={[s.stage, field?.position === 'side' && s.row]}>
      <View style={{ width: layout.width * layout.scale, height: layout.height * layout.scale, overflow: 'hidden' }}>
        <View style={{ width: layout.width, height: layout.height, transform: [{ scale: layout.scale }], transformOrigin: 'top left' }}>
          <DarkMode.Provider value={dark}>
            <Screen
              now={now}
              mosque={field?.vipps ? { ...mosque, vipps_number: null, vipps_url: null } : mosque}
              state={state}
              brand={brand}
              {...screenOptionsOf(settings)}
              pauses={pauses}
            />
          </DarkMode.Provider>
        </View>
      </View>
      {field ? <Field field={field} brand={brand} dark={resting || dark} dim={settings.dim && screen === 'hvile'} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { width: 1920, height: 1080, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  side: { width: FIXED_SIDE_WIDTH, height: 1080, paddingHorizontal: 28, paddingVertical: 48, alignItems: 'center', justifyContent: 'center', gap: 40, borderLeftWidth: 2 },
  bottom: { width: 1920, height: FIXED_BOTTOM_HEIGHT, paddingHorizontal: 64, flexDirection: 'row', alignItems: 'center', gap: 48, borderTopWidth: 2 },
  light: { backgroundColor: ink.card, borderColor: ink.line },
  dark: { backgroundColor: ink.night900, borderColor: ink.night700 },
  vippsSide: { alignItems: 'center', gap: 20, alignSelf: 'stretch' },
  vippsBottom: { flexDirection: 'row', alignItems: 'center', gap: 28 },
  centered: { alignItems: 'center', alignSelf: 'stretch' },
  title: { fontSize: 40, fontWeight: '800', color: ink.text, textAlign: 'center' },
  label: { fontSize: 28, fontWeight: '600', color: ink.muted },
  labelDark: { color: ink.mist500 },
  number: { fontSize: 72, fontWeight: '800', letterSpacing: -1.5 },
  numberBottom: { fontSize: 60, fontWeight: '800', letterSpacing: -1.2 },
  ruleSide: { alignSelf: 'stretch', height: 2 },
  ruleBottom: { width: 2, height: 90 },
  textSide: { fontWeight: '700', color: ink.text, textAlign: 'center', alignSelf: 'stretch' },
  textBottom: { flex: 1, fontSize: 40, lineHeight: 50, fontWeight: '700', color: ink.text },
  onDark: { color: ink.mist100 },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: ink.night950, opacity: 0.5 },
});
