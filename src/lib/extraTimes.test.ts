import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PrayerDay } from '../api/types.ts';
import { activeDayMoment, buildDayMoments, buildExtraTimes } from './extraTimes.ts';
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
    'duha 06:38',
    'midnight 00:24',
    'tahajjud 00:58-04:10',
  ]);
  assert.ok(moments.every((moment) => !moment.forbidden));
});

test('without the flag Duha is a plain time and never the current state', () => {
  const moments = [
    ...buildDayMoments(osloPrevious, previousBase, 'oslo', oslo),
    ...buildDayMoments(oslo, base, 'oslo', osloNext),
  ];
  for (const time of ['06:38', '09:00', '12:20', '12:24']) {
    assert.equal(activeDayMoment(moments, at('20-03-2027', time)), null);
  }
  assert.equal(activeDayMoment(moments, at('20-03-2027', '02:00'))?.name, 'tahajjud');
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

test('the current state is a running forbidden window, then a running window, else nothing', () => {
  const moments = [
    ...buildDayMoments(osloPrevious, previousBase, 'oslo', oslo, { forbidden: true }),
    ...buildDayMoments(oslo, base, 'oslo', osloNext, { forbidden: true }),
  ];
  const active = (time: string, day = '20-03-2027') =>
    activeDayMoment(moments, at(day, time))?.name ?? null;

  assert.equal(active('00:10'), null);
  assert.equal(active('02:00'), 'tahajjud');
  assert.equal(active('05:00'), null);
  assert.equal(active('06:16'), 'sunrise-forbidden');
  assert.equal(active('06:38'), 'duha');
  assert.equal(active('12:19'), 'zawal-forbidden');
  assert.equal(active('12:29'), null);
  assert.equal(active('15:00'), null);
  assert.equal(active('18:34'), 'sunset-forbidden');
  assert.equal(active('18:35'), null);
  assert.equal(active('00:30', '21-03-2027'), null);
  assert.equal(active('04:09', '21-03-2027'), 'tahajjud');
});

test('Duha is never the current state on days where the feed sunrise is substituted', () => {
  for (const forbidden of [false, true]) {
    const summerBase = parseDayKey('21-06-2027');
    const summer = buildDayMoments(tromsoMidnightSun, summerBase, 'oslo', null, { forbidden });
    const summerDuha = summer.find((moment) => moment.name === 'duha');
    assert.equal(summerDuha && osloClock(summerDuha.start), '01:07');
    assert.equal(summerDuha?.end, null);
    for (const time of ['01:07', '01:30', '05:00', '09:00', '12:40']) {
      assert.notEqual(activeDayMoment(summer, at('21-06-2027', time))?.name, 'duha');
    }

    const winterBase = parseDayKey('28-12-2026');
    const winter = buildDayMoments(tromsoPolarNight, winterBase, 'oslo', null, { forbidden });
    const winterDuha = winter.find((moment) => moment.name === 'duha');
    assert.equal(winterDuha && osloClock(winterDuha.start), '12:07');
    assert.equal(winterDuha?.end, null);
  }
  const plain = buildDayMoments(tromsoMidnightSun, parseDayKey('21-06-2027'), 'oslo', null);
  assert.equal(activeDayMoment(plain, at('21-06-2027', '05:00')), null);
  assert.equal(activeDayMoment(plain, at('21-06-2027', '09:00')), null);
});

test('Duha has no running state when the feed lacks the end of Fajr', () => {
  const partial = row('20-03-2027', { ...oslo, fajr_endtime: null });
  const duha = buildDayMoments(partial, base, 'oslo', osloNext, { forbidden: true }).find(
    (moment) => moment.name === 'duha',
  );
  assert.equal(duha && osloClock(duha.start), '06:38');
  assert.equal(duha?.end, null);
});

test('yesterday keeps Tahajjud running after midnight on the spring clock change', () => {
  const before = row('27-03-2027', { ...oslo, date: '27-03-2027' });
  const changeDay = row('28-03-2027', { ...oslo, date: '28-03-2027', fajr: '04:45' });
  const moments = buildDayMoments(before, parseDayKey('27-03-2027'), 'oslo', changeDay);
  const tahajjud = moments.find((moment) => moment.name === 'tahajjud');
  assert.equal(tahajjud && tahajjud.end && osloClock(tahajjud.end), '04:45');
  assert.equal(tahajjud?.end?.toISOString(), '2027-03-28T02:45:00.000Z');
  assert.equal(activeDayMoment(moments, at('28-03-2027', '03:30'))?.name, 'tahajjud');
});
