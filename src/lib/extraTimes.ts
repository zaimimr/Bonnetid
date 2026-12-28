import type { PrayerDay } from '@/api/types';
import { formatZonedClock, wallClockToDate, type PrayerTimeZone } from './time.ts';
import { t } from './i18n.ts';

export type ExtraTimeName = 'duha' | 'midnight' | 'tahajjud';

export type ExtraTime = {
  name: ExtraTimeName;
  label: string;
  note: string;
  time: string;
  date: Date;
};

export const DUHA_AFTER_SUNRISE_MINUTES = 20;

const MINUTE_MS = 60 * 1000;
const HALF_DAY_MS = 12 * 60 * MINUTE_MS;

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

type Anchors = {
  sunrise: Date | null;
  noon: Date | null;
  maghrib: Date | null;
  nextFajr: Date | null;
};

function dayAnchors(
  day: PrayerDay,
  baseDate: Date,
  zone: PrayerTimeZone,
  nextDay?: PrayerDay | null,
): Anchors {
  const at = (clock: string | null, date = baseDate) =>
    clock ? wallClockToDate(date, clock, zone) : null;
  return {
    sunrise: at(day.shuruq_sunrise ?? day.fajr_endtime),
    noon: at(day.istiwa_noon ?? day.duhr),
    maghrib: at(day.maghrib),
    nextFajr: at(nextDay?.fajr ?? day.fajr, addDays(baseDate, 1)),
  };
}

export function buildExtraTimes(
  day: PrayerDay,
  baseDate: Date,
  zone: PrayerTimeZone = 'oslo',
  nextDay?: PrayerDay | null,
): ExtraTime[] {
  const { sunrise, noon, maghrib, nextFajr } = dayAnchors(day, baseDate, zone, nextDay);

  const entries: Omit<ExtraTime, 'time'>[] = [];

  if (sunrise) {
    entries.push({
      name: 'duha',
      label: t('prayer.duha'),
      note: t('prayer.fromMinAfterSunrise', { DUHA_AFTER_SUNRISE_MINUTES }),
      date: new Date(sunrise.getTime() + DUHA_AFTER_SUNRISE_MINUTES * MINUTE_MS),
    });
  }

  if (noon) {
    entries.push({
      name: 'midnight',
      label: t('prayer.midnight'),
      note: t('prayer.n12HoursAfterMidday'),
      date: new Date(noon.getTime() + HALF_DAY_MS),
    });
  }

  if (maghrib && nextFajr && nextFajr.getTime() > maghrib.getTime()) {
    const night = nextFajr.getTime() - maghrib.getTime();
    entries.push({
      name: 'tahajjud',
      label: t('prayer.tahajjud'),
      note: t('prayer.lastThirdOfThe'),
      date: new Date(maghrib.getTime() + Math.round((night * 2) / 3)),
    });
  }

  return entries
    .map((entry) => ({ ...entry, time: formatZonedClock(entry.date, zone) }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

export type DayMomentName =
  | 'sunrise-forbidden'
  | 'ishraq'
  | 'duha'
  | 'zawal-forbidden'
  | 'sunset-forbidden'
  | 'midnight'
  | 'tahajjud';

export type DayMoment = {
  name: DayMomentName;
  forbidden: boolean;
  start: Date;
  end: Date | null;
  time: string;
  endTime: string | null;
};

export const MAX_FORBIDDEN_WINDOW_MINUTES = 60;

function forbiddenWindow(
  name: DayMomentName,
  start: Date | null,
  end: Date | null,
): Omit<DayMoment, 'time' | 'endTime'> | null {
  if (!start || !end) return null;
  const minutes = (end.getTime() - start.getTime()) / MINUTE_MS;
  if (minutes <= 0 || minutes > MAX_FORBIDDEN_WINDOW_MINUTES) return null;
  return { name, forbidden: true, start, end };
}

export function buildDayMoments(
  day: PrayerDay,
  baseDate: Date,
  zone: PrayerTimeZone = 'oslo',
  nextDay?: PrayerDay | null,
  options: { forbidden: boolean } = { forbidden: false },
): DayMoment[] {
  const at = (clock: string | null) => (clock ? wallClockToDate(baseDate, clock, zone) : null);
  const { noon, nextFajr } = dayAnchors(day, baseDate, zone, nextDay);
  const extras = buildExtraTimes(day, baseDate, zone, nextDay);
  const extra = (name: ExtraTimeName) => extras.find((entry) => entry.name === name)?.date ?? null;
  const duha = extra('duha');
  const midnight = extra('midnight');
  const tahajjud = extra('tahajjud');

  const istiwa = at(day.istiwa_noon);
  const dhuhr = at(day.duhr);
  const sunriseWindow = options.forbidden
    ? forbiddenWindow('sunrise-forbidden', at(day.fajr_endtime), duha)
    : null;
  const zawalWindow =
    options.forbidden && istiwa && dhuhr
      ? forbiddenWindow(
          'zawal-forbidden',
          new Date(2 * istiwa.getTime() - dhuhr.getTime()),
          dhuhr,
        )
      : null;
  const sunsetWindow = options.forbidden
    ? forbiddenWindow('sunset-forbidden', at(day.asr_endtime), at(day.maghrib))
    : null;

  const moments: Omit<DayMoment, 'time' | 'endTime'>[] = [];
  if (sunriseWindow) {
    moments.push(sunriseWindow);
    moments.push({ name: 'ishraq', forbidden: false, start: sunriseWindow.end!, end: null });
  }
  if (duha) {
    const end = zawalWindow?.start ?? noon;
    moments.push({
      name: 'duha',
      forbidden: false,
      start: duha,
      end: end && end.getTime() > duha.getTime() ? end : null,
    });
  }
  if (zawalWindow) moments.push(zawalWindow);
  if (sunsetWindow) moments.push(sunsetWindow);
  if (midnight) moments.push({ name: 'midnight', forbidden: false, start: midnight, end: null });
  if (tahajjud) moments.push({ name: 'tahajjud', forbidden: false, start: tahajjud, end: nextFajr });

  return moments
    .map((moment, index) => ({ moment, index }))
    .sort((a, b) => a.moment.start.getTime() - b.moment.start.getTime() || a.index - b.index)
    .map(({ moment }) => ({
      ...moment,
      time: formatZonedClock(moment.start, zone),
      endTime: moment.end ? formatZonedClock(moment.end, zone) : null,
    }));
}

export type DayMomentStatus = { active: DayMoment | null; next: DayMoment | null };

export function dayMomentStatus(moments: DayMoment[], now: Date): DayMomentStatus {
  const time = now.getTime();
  const running = moments
    .filter((moment) => moment.end && moment.start.getTime() <= time && time < moment.end.getTime())
    .sort((a, b) => b.start.getTime() - a.start.getTime());
  const upcoming = moments
    .filter((moment) => moment.start.getTime() > time)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  return {
    active: running.find((moment) => moment.forbidden) ?? running[0] ?? null,
    next: upcoming[0] ?? null,
  };
}
