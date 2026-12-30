import { useCalendars } from 'expo-localization';
import { useOptInFeature } from '@/hooks/useFeature';
import { displayClock, resolveClockStyle, type ClockStyle } from '@/lib/clock';
import { useSettings } from '@/store/settings';

export function useClockStyle(): ClockStyle {
  const preference = useSettings((state) => state.clockFormat);
  const [calendar] = useCalendars();
  const twelveHourEnabled = useOptInFeature('clock-12h');
  return resolveClockStyle(preference, calendar?.uses24hourClock, twelveHourEnabled);
}

export function useClock() {
  const style = useClockStyle();
  return (time: string | null | undefined, marker: boolean = true) =>
    displayClock(time, style, marker);
}
