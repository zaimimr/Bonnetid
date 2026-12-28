import { useCalendars } from 'expo-localization';
import { displayClock, resolveClockStyle, type ClockStyle } from '@/lib/clock';
import { useSettings } from '@/store/settings';

export function useClockStyle(): ClockStyle {
  const preference = useSettings((state) => state.clockFormat);
  const [calendar] = useCalendars();
  return resolveClockStyle(preference, calendar?.uses24hourClock);
}

export function useClock() {
  const style = useClockStyle();
  return (time: string | null | undefined, marker: boolean = true) =>
    displayClock(time, style, marker);
}
