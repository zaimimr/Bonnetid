import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PrayerDay } from '../api/types.ts';
import { buildDayMoments, buildExtraTimes, dayMomentStatus } from './extraTimes.ts';
import { osloOffsetMinutes, osloWallClockToDate, parseDayKey } from './time.ts';

function row(date: string, times: Partial<PrayerDay>): PrayerDay {
  return {
    location: 'NO0301',
    date,
    kommune: 'Oslo',
    hijri_date: '',
    fajr: null,
    fajr_endtime: null,
    shuruq_sunrise: null,
    istiwa_noon: null,
    duhr: null,
    asr: null,
    shadow_1x: null,
    shadow_2x: null,
    wusta_noon_sunset: null,
    asr_endtime: null,
    ghrub_sunset: null,
    maghrib: null,
    isha: null,
    muntasafallayl_midnight: null,
    ...times,
  };
}

const oslo = row('20-03-2027', {
  fajr: '04:13',
  fajr_endtime: '06:16',
  shuruq_sunrise: '06:18',
  istiwa_noon: '12:24',
  duhr: '12:29',
  asr: '16:18',
  asr_endtime: '18:16',
  ghrub_sunset: '18:30',
  maghrib: '18:35',
  isha: '20:28',
});
const osloNext = row('21-03-2027', { ...oslo, date: '21-03-2027', fajr: '04:10' });
const osloPrevious = row('19-03-2027', { ...oslo, date: '19-03-2027' });
const base = parseDayKey('20-03-2027');
const previousBase = parseDayKey('19-03-2027');

const tromsoPolarNight = row('28-12-2026', {
  fajr: '05:02',
  fajr_endtime: '06:19',
  shuruq_sunrise: '11:47',
  istiwa_noon: '11:47',
  duhr: '11:52',
  asr: '14:29',
  asr_endtime: '16:57',
  ghrub_sunset: '11:47',
  maghrib: '17:17',
  isha: '18:31',
});

const tromsoMidnightSun = row('21-06-2027', {
  fajr: '04:38',
  fajr_endtime: '06:02',
  shuruq_sunrise: '00:47',
  istiwa_noon: '12:47',
  duhr: '12:57',
  asr: '16:08',
  asr_endtime: '19:15',
  ghrub_sunset: '00:47',
  maghrib: '19:35',
  isha: '20:55',
});

function osloClock(instant: Date): string {
  const shifted = new Date(instant.getTime() + osloOffsetMinutes(instant) * 60_000);
  return shifted.toISOString().slice(11, 16);
}

function summary(day: PrayerDay, date: Date, next: PrayerDay | null, forbidden: boolean) {
  return buildDayMoments(day, date, 'oslo', next, { forbidden }).map((moment) =>
    moment.end
      ? `${moment.name} ${osloClock(moment.start)}-${osloClock(moment.end)}`
      : `${moment.name} ${osloClock(moment.start)}`,
  );
}

function at(day: string, time: string): Date {
  return osloWallClockToDate(parseDayKey(day), time);
}

test('without the flag the block holds the same three times as the day page', () => {
  const moments = buildDayMoments(oslo, base, 'oslo', osloNext);
  const dayPage = buildExtraTimes(oslo, base, 'oslo', osloNext);
  assert.deepEqual(
    moments.map((moment) => [moment.name, moment.time]),
    dayPage.map((entry) => [entry.name, entry.time]),
  );
  assert.deepEqual(summary(oslo, base, osloNext, false), [
    'duha 06:38-12:24',
    'midnight 00:24',
    'tahajjud 00:58-04:10',
  ]);
  assert.ok(moments.every((moment) => !moment.forbidden));
});

test('with the flag the three forbidden windows and ishraq come from the feed times', () => {
  assert.deepEqual(summary(oslo, base, osloNext, true), [
    'sunrise-forbidden 06:16-06:38',
    'ishraq 06:38',
    'duha 06:38-12:19',
    'zawal-forbidden 12:19-12:29',
    'sunset-forbidden 18:16-18:35',
    'midnight 00:24',
    'tahajjud 00:58-04:10',
  ]);
});

test('zawal window mirrors the gap between midday and Dhuhr', () => {
  const summer = row('21-06-2027', { ...oslo, date: '21-06-2027', istiwa_noon: '13:18', duhr: '13:28' });
  const moments = summary(summer, parseDayKey('21-06-2027'), null, true);
  assert.ok(moments.includes('zawal-forbidden 13:08-13:28'));
});

test('substituted high-latitude days show no sunrise window and no ishraq', () => {
  const polar = summary(tromsoPolarNight, parseDayKey('28-12-2026'), null, true);
  assert.ok(!polar.some((line) => line.startsWith('sunrise-forbidden')));
  assert.ok(!polar.some((line) => line.startsWith('ishraq')));
  assert.ok(polar.includes('zawal-forbidden 11:42-11:52'));
  assert.ok(polar.includes('sunset-forbidden 16:57-17:17'));

  const summer = summary(tromsoMidnightSun, parseDayKey('21-06-2027'), null, true);
  assert.ok(!summer.some((line) => line.startsWith('sunrise-forbidden')));
  assert.ok(!summer.some((line) => line.startsWith('ishraq')));
  assert.ok(summer.includes('sunset-forbidden 19:15-19:35'));
});

test('a window is left out when the feed lacks one of its times', () => {
  const partial = row('20-03-2027', { ...oslo, asr_endtime: null, istiwa_noon: null });
  const moments = summary(partial, base, osloNext, true);
  assert.ok(!moments.some((line) => line.startsWith('sunset-forbidden')));
  assert.ok(!moments.some((line) => line.startsWith('zawal-forbidden')));
  assert.ok(moments.includes('sunrise-forbidden 06:16-06:38'));
});

test('status prefers a running forbidden window, then a running window, then the next time', () => {
  const moments = [
    ...buildDayMoments(osloPrevious, previousBase, 'oslo', oslo, { forbidden: true }),
    ...buildDayMoments(oslo, base, 'oslo', osloNext, { forbidden: true }),
  ];
  const status = (time: string, day = '20-03-2027') => {
    const { active, next } = dayMomentStatus(moments, at(day, time));
    return [active?.name ?? null, next?.name ?? null];
  };

  assert.deepEqual(status('00:10'), [null, 'midnight']);
  assert.deepEqual(status('02:00'), ['tahajjud', 'sunrise-forbidden']);
  assert.deepEqual(status('05:00'), [null, 'sunrise-forbidden']);
  assert.deepEqual(status('06:16'), ['sunrise-forbidden', 'ishraq']);
  assert.deepEqual(status('06:38'), ['duha', 'zawal-forbidden']);
  assert.deepEqual(status('12:19'), ['zawal-forbidden', 'sunset-forbidden']);
  assert.deepEqual(status('12:29'), [null, 'sunset-forbidden']);
  assert.deepEqual(status('18:34'), ['sunset-forbidden', 'midnight']);
  assert.deepEqual(status('18:35'), [null, 'midnight']);
  assert.deepEqual(status('00:30', '21-03-2027'), [null, 'tahajjud']);
  assert.deepEqual(status('04:09', '21-03-2027'), ['tahajjud', null]);
});

test('yesterday keeps Tahajjud running after midnight on the spring clock change', () => {
  const before = row('27-03-2027', { ...oslo, date: '27-03-2027' });
  const changeDay = row('28-03-2027', { ...oslo, date: '28-03-2027', fajr: '04:45' });
  const moments = buildDayMoments(before, parseDayKey('27-03-2027'), 'oslo', changeDay);
  const tahajjud = moments.find((moment) => moment.name === 'tahajjud');
  assert.equal(tahajjud && tahajjud.end && osloClock(tahajjud.end), '04:45');
  assert.equal(tahajjud?.end?.toISOString(), '2027-03-28T02:45:00.000Z');
  const { active } = dayMomentStatus(moments, at('28-03-2027', '03:30'));
  assert.equal(active?.name, 'tahajjud');
});
