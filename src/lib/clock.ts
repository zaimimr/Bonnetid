import { t } from './i18n.ts';

export type ClockPreference = 'auto' | '24' | '12';
export type ClockStyle = '24' | '12';

const WALL_CLOCK = /^(\d{1,2}):(\d{2})$/;
const NOON = 12;

export function resolveClockStyle(
  preference: ClockPreference,
  deviceUses24Hour: boolean | null | undefined,
  twelveHourEnabled: boolean,
): ClockStyle {
  if (!twelveHourEnabled) return '24';
  if (preference !== 'auto') return preference;
  return deviceUses24Hour === false ? '12' : '24';
}

export function displayClock(
  time: string | null | undefined,
  style: ClockStyle,
  marker: boolean = true,
): string {
  if (time == null) return '–';
  if (style === '24') return time;

  const match = WALL_CLOCK.exec(time);
  if (!match) return time;

  const hours = Number(match[1]);
  const clock = `${hours % NOON || NOON}:${match[2]}`;
  if (!marker) return clock;
  return t(hours < NOON ? 'common.clock.am' : 'common.clock.pm', { time: clock });
}

export function displayClockRange(
  start: string | null | undefined,
  end: string | null | undefined,
  style: ClockStyle,
): [string, string] {
  const half = (time: string | null | undefined) => {
    const match = time == null ? null : WALL_CLOCK.exec(time);
    return match ? Number(match[1]) < NOON : null;
  };
  return [displayClock(start, style, half(start) !== half(end)), displayClock(end, style)];
}
