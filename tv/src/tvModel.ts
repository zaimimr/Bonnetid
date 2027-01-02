import type { HijriDay, Mosque, MosqueJamat, PrayerDay } from '../../src/api/types.ts';
import { parseHijriDate } from '../../src/lib/hijri.ts';
import {
  adhanTimesFromSchedule,
  buildDaySchedule,
  jamatTimesForDate,
  mosqueJamatForDate,
  type PrayerName,
} from '../../src/lib/prayerSchedule.ts';
import { osloWallClockToDate, parseDayKey } from '../../src/lib/time.ts';

export type ScreenId =
  | 'main'
  | 'lobby'
  | 'plakat'
  | 'rad'
  | 'iqamah'
  | 'jumuah'
  | 'ramadan'
  | 'taraweeh'
  | 'dua'
  | 'hvile'
  | 'eid'
  | 'app';

export type BaseScreen = 'main' | 'lobby' | 'plakat' | 'rad' | 'app';

export const APP_URL = 'https://bonnetid-tv.zaim-imran.workers.dev/app';

export type TvPrayer = {
  name: PrayerName;
  label: string;
  isPrayer: boolean;
  azan: Date;
  iqamah: Date | null;
};

export type TvDay = {
  iso: string;
  prayers: TvPrayer[];
  hijri: HijriDay | null;
};

export type TvState = {
  now: Date;
  yesterday: TvDay | null;
  today: TvDay;
  tomorrow: TvDay | null;
  jummah: Date[];
  ramadanDay: number | null;
  eidPrayers: Date[];
  duaUntil: Date | null;
};

const MINUTE = 60_000;
export const IQAMAH_LEAD_MINUTES = 10;
export const NIGHT_AFTER_ISHA_IQAMAH_MINUTES = 30;
export const TARAWEEH_AFTER_ISHA_MINUTES = 15;
export const TARAWEEH_LENGTH_MINUTES = 90;
export const EID_GRACE_MINUTES = 30;
export const JUMUAH_GRACE_MINUTES = 30;
export const DUA_SHOW_MINUTES = 4;

type AsrPreference = 'irn' | 'shadow_1x' | 'shadow_2x' | 'wusta';

export function asrPreferenceOf(method: Mosque['asr_method'] | undefined): AsrPreference {
  if (method === 'SHADOW_1X') return 'shadow_1x';
  if (method === 'SHADOW_2X') return 'shadow_2x';
  if (method === 'WUSTA') return 'wusta';
  return 'irn';
}

export function isoOfDayKey(dayKey: string): string {
  const [day, month, year] = dayKey.split('-');
  return `${year}-${month}-${day}`;
}

function localClockToDate(iso: string, clock: string): Date | null {
  const [year, month, day] = iso.split('-').map(Number);
  const [hours, minutes] = clock.split(':').map(Number);
  if ([year, month, day, hours, minutes].some(Number.isNaN)) return null;
  return new Date(year, month - 1, day, hours, minutes);
}

export function buildTvDay(
  day: PrayerDay,
  nextDay: PrayerDay | null,
  mosque: Mosque | undefined,
  periods: MosqueJamat[] | undefined,
  hijriRows: HijriDay[],
): TvDay {
  const iso = isoOfDayKey(day.date);
  const entries = buildDaySchedule(day, parseDayKey(day.date), asrPreferenceOf(mosque?.asr_method), 'oslo', nextDay);
  const { jamat, jummah } = mosqueJamatForDate(mosque, periods, iso);
  const jamatTimes = jamatTimesForDate(jamat, iso, adhanTimesFromSchedule(entries), jummah, null);
  const prayers = entries.map((entry) => {
    const iqamah = entry.isPrayer ? jamatTimes[entry.name] : undefined;
    return {
      name: entry.name,
      label: entry.label,
      isPrayer: entry.isPrayer,
      azan: entry.date,
      iqamah: iqamah ? localClockToDate(iso, iqamah) : null,
    };
  });
  return { iso, prayers, hijri: hijriRows.find((row) => row.gregorian_date === iso) ?? null };
}

export function jummahInstants(mosque: Mosque | undefined, periods: MosqueJamat[] | undefined, iso: string): Date[] {
  const [year, month, day] = iso.split('-').map(Number);
  if (new Date(Date.UTC(year, month - 1, day)).getUTCDay() !== 5) return [];
  return mosqueJamatForDate(mosque, periods, iso)
    .jummah.map((entry) => osloWallClockToDate(iso, entry.jummah))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());
}

export function eidPrayersOn(mosque: Mosque | undefined, day: TvDay): Date[] {
  const hijri = day.hijri ? parseHijriDate(day.hijri.hijri_date) : null;
  const isEid = hijri != null && ((hijri.month === 10 && hijri.day === 1) || (hijri.month === 12 && hijri.day === 10));
  if (!isEid || !mosque?.show_eid) return [];
  return mosque.eid_prayers
    .map((time) => osloWallClockToDate(day.iso, time))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());
}

export function ramadanDayOf(day: TvDay): number | null {
  const hijri = day.hijri ? parseHijriDate(day.hijri.hijri_date) : null;
  return hijri?.month === 9 ? hijri.day : null;
}

function prayer(day: TvDay | null, name: PrayerName): TvPrayer | null {
  return day?.prayers.find((entry) => entry.name === name) ?? null;
}

function at(entry: TvPrayer | null): Date | null {
  return entry ? (entry.iqamah ?? entry.azan) : null;
}

function plus(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MINUTE);
}

export function taraweehStart(day: TvDay): Date | null {
  const isha = at(prayer(day, 'isha'));
  return isha ? plus(isha, TARAWEEH_AFTER_ISHA_MINUTES) : null;
}

export function upcomingIqamah(state: TvState, lead = IQAMAH_LEAD_MINUTES): TvPrayer | null {
  const now = state.now.getTime();
  return (
    state.today.prayers.find((entry) => {
      if (!entry.iqamah || entry.azan.getTime() > now) return false;
      const left = entry.iqamah.getTime() - now;
      return left > 0 && left <= lead * MINUTE;
    }) ?? null
  );
}

export function nightEnd(state: TvState): TvPrayer | null {
  const now = state.now.getTime();
  const fajrToday = prayer(state.today, 'fajr');
  if (fajrToday && now < fajrToday.azan.getTime()) return fajrToday;
  return prayer(state.tomorrow, 'fajr');
}

export function isNight(state: TvState): boolean {
  const now = state.now.getTime();
  const fajr = prayer(state.today, 'fajr');
  if (fajr && now < fajr.azan.getTime()) return true;
  const isha = prayer(state.today, 'isha');
  if (!isha) return false;
  const after = isha.iqamah
    ? plus(isha.iqamah, NIGHT_AFTER_ISHA_IQAMAH_MINUTES)
    : plus(isha.azan, NIGHT_AFTER_ISHA_IQAMAH_MINUTES * 2);
  const start = state.ramadanDay != null ? plus(taraweehStart(state.today) ?? after, TARAWEEH_LENGTH_MINUTES) : after;
  return now >= start.getTime();
}

export const ROTATION_SECONDS = [10, 20, 30, 60] as const;

export type Rotation = {
  screens: BaseScreen[];
  seconds: number;
  iqamahLead?: number;
};

export function rotationSlot(rotation: Rotation, now: Date): number {
  const count = Math.max(1, rotation.screens.length);
  return Math.floor(now.getTime() / (rotation.seconds * 1000)) % count;
}

export function rotationScreen(rotation: Rotation, now: Date): BaseScreen {
  return rotation.screens[rotationSlot(rotation, now)] ?? 'main';
}

export function pickScreen(state: TvState, rotation: Rotation): ScreenId {
  const now = state.now.getTime();
  if (state.duaUntil && now < state.duaUntil.getTime()) return 'dua';
  const base = rotationScreen(rotation, state.now);
  if (rotation.screens.length === 1 && base === 'plakat') return 'plakat';

  const lastEid = state.eidPrayers[state.eidPrayers.length - 1];
  const fajr = prayer(state.today, 'fajr');
  if (lastEid && fajr && now >= fajr.azan.getTime() && now < plus(lastEid, EID_GRACE_MINUTES).getTime()) {
    return 'eid';
  }

  const lastJummah = state.jummah[state.jummah.length - 1];
  const sunrise = prayer(state.today, 'fajr_endtime');
  const jumuahOpen =
    lastJummah != null &&
    sunrise != null &&
    now >= sunrise.azan.getTime() &&
    now < plus(lastJummah, JUMUAH_GRACE_MINUTES).getTime();

  const iqamah = upcomingIqamah(state, rotation.iqamahLead);
  if (iqamah && !(jumuahOpen && iqamah.name === 'duhr')) return 'iqamah';
  if (jumuahOpen) return 'jumuah';

  if (state.ramadanDay != null) {
    const asr = prayer(state.today, 'asr');
    const maghrib = prayer(state.today, 'maghrib');
    const maghribDone = at(maghrib);
    if (asr && maghrib && maghribDone && now >= asr.azan.getTime() && now < maghribDone.getTime()) {
      return 'ramadan';
    }
    const start = taraweehStart(state.today);
    if (maghribDone && start && now >= maghribDone.getTime() && now < plus(start, TARAWEEH_LENGTH_MINUTES).getTime()) {
      return 'taraweeh';
    }
  }

  if (isNight(state)) return 'hvile';
  return base;
}

export type NowNext = {
  current: TvPrayer | null;
  next: TvPrayer | null;
  nextIsTomorrow: boolean;
};

export function nowAndNext(state: TvState): NowNext {
  const now = state.now.getTime();
  const prayers = state.today.prayers.filter((entry) => entry.isPrayer);
  const next = prayers.find((entry) => entry.azan.getTime() > now) ?? null;
  const passed = prayers.filter((entry) => entry.azan.getTime() <= now);
  let current: TvPrayer | null = passed[passed.length - 1] ?? prayer(state.yesterday, 'isha');
  const sunrise = prayer(state.today, 'fajr_endtime');
  if (current?.name === 'fajr' && sunrise && now >= sunrise.azan.getTime()) current = null;
  if (next) return { current, next, nextIsTomorrow: false };
  const tomorrowFajr = prayer(state.tomorrow, 'fajr');
  return { current, next: tomorrowFajr, nextIsTomorrow: true };
}

export function isDone(entry: TvPrayer, now: Date, current: string | null | undefined): boolean {
  return entry.azan.getTime() <= now.getTime() && entry.name !== current;
}

export function isDark(state: TvState): boolean {
  const now = state.now.getTime();
  const sunrise = prayer(state.today, 'fajr_endtime');
  const maghrib = prayer(state.today, 'maghrib');
  return (sunrise != null && now < sunrise.azan.getTime()) || (maghrib != null && now >= maghrib.azan.getTime());
}

export const COUNTDOWNS = ['text', 'arc'] as const;
export type CountdownStyle = (typeof COUNTDOWNS)[number];

export type Countdown = { label: string; target: Date; left: string; progress: number };

export function countdownOf(state: TvState): Countdown | null {
  const { current, next } = nowAndNext(state);
  const now = state.now.getTime();
  const waiting = current?.iqamah && current.iqamah.getTime() > now ? current.iqamah : null;
  const target = waiting ?? next?.azan;
  if (!target) return null;
  const from = (current ?? prayer(state.today, 'fajr_endtime'))?.azan.getTime() ?? now;
  const span = target.getTime() - from;
  const seconds = Math.max(0, Math.ceil((target.getTime() - now) / 1000));
  const two = (value: number) => String(value).padStart(2, '0');
  const clock = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  return {
    label: waiting ? 'Iqamah om' : current ? `${next?.label} om` : 'Azan om',
    target,
    left: seconds >= 3600 ? `${two(Math.floor(seconds / 3600))}:${clock}` : clock,
    progress: span > 0 ? Math.min(1, Math.max(0, (now - from) / span)) : 0,
  };
}

export type TaraweehPause = { pause: number; rakat: number; total: number };

export const TARAWEEH_RAKAT = 20;

export function pauseInfo(pauses: number): TaraweehPause {
  const pause = Math.min(Math.max(pauses, 1), TARAWEEH_RAKAT / 4);
  return { pause, rakat: pause * 4, total: TARAWEEH_RAKAT };
}

export function minutesUntil(now: Date, target: Date): number {
  return Math.max(0, Math.ceil((target.getTime() - now.getTime()) / MINUTE));
}

export const FIXED_POSITIONS = ['off', 'side', 'bottom'] as const;
export type FixedPosition = (typeof FIXED_POSITIONS)[number];
export const FIXED_SIDE_WIDTH = 360;
export const FIXED_BOTTOM_HEIGHT = 150;

export type FixedConfig = { fixed: FixedPosition; fixedText: string; fixedHide: readonly ScreenId[] };
export type Donation = { number: string | null; url: string | null };
export type FixedField = {
  position: Exclude<FixedPosition, 'off'>;
  vipps: { number: string; url: string | null } | null;
  text: string | null;
};

export function fixedFieldOf(screen: ScreenId, config: FixedConfig, { number, url }: Donation): FixedField | null {
  const text = config.fixedText.trim() || null;
  if (config.fixed === 'off' || config.fixedHide.includes(screen) || (!number && !text)) return null;
  return { position: config.fixed, vipps: number ? { number, url } : null, text };
}

export function fixedLayout(position: FixedField['position']): { width: number; height: number; scale: number } {
  const scale = position === 'side' ? (1920 - FIXED_SIDE_WIDTH) / 1920 : (1080 - FIXED_BOTTOM_HEIGHT) / 1080;
  return { width: Math.round(1920 / (position === 'side' ? 1 : scale)), height: Math.round(1080 / (position === 'side' ? scale : 1)), scale };
}

const NATURAL_BREAK = /[.!?)] +(?=\p{Lu})|\n| {2,}/gu;

export function pagesOf(text: string, rows: readonly string[], lines: number): string[] {
  if (rows.length <= lines) return [text];
  const starts: number[] = [];
  let from = 0;
  for (const row of rows) {
    const words = row.trim();
    const start = Math.max(from, text.indexOf(words, from));
    starts.push(start);
    from = start + words.length;
  }
  const count = Math.ceil(rows.length / lines);
  const rowAt = (page: number) => Math.round((page * rows.length) / count);
  const cuts = [0];
  for (let page = 1; page < count; page += 1) {
    const row = rowAt(page);
    const cut = starts[row];
    const roomForMore = rowAt(page + 1) - row < lines;
    const natural = [...text.slice(starts[row - 1], cut).matchAll(NATURAL_BREAK)].pop();
    cuts.push(roomForMore && natural ? starts[row - 1] + natural.index + natural[0].length : cut);
  }
  return cuts.map((cut, page) => text.slice(cut, cuts[page + 1]).trim());
}

export function spreadLabels(positions: readonly number[], gap: number): number[] {
  const placed = [...positions];
  for (let round = 0; round < 100; round += 1) {
    for (let i = 1; i < placed.length; i += 1) {
      const push = (gap - (placed[i] - placed[i - 1])) / 2;
      if (push <= 0) continue;
      placed[i - 1] -= push;
      placed[i] += push;
    }
  }
  return placed;
}
