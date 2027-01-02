import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Mosque, MosqueJamat, PrayerDay } from '../../src/api/types.ts';
import { osloWallClockToDate } from '../../src/lib/time.ts';
import { buildTvDay, countdownOf, fixedFieldOf, fixedLayout, isDark, isDone, jummahInstants, nowAndNext, pagesOf, pickScreen, rotationScreen, spreadLabels, type BaseScreen, type ScreenId, type TvState } from './tvModel.ts';

const only = (screen: BaseScreen) => ({ screens: [screen], seconds: 20 });

function day(date: string): PrayerDay {
  return {
    location: 'NO0301',
    date,
    kommune: 'Oslo',
    hijri_date: '',
    fajr: '06:05',
    fajr_endtime: '08:23',
    shuruq_sunrise: '08:23',
    istiwa_noon: '12:10',
    duhr: '12:16',
    asr: '13:41',
    shadow_1x: '13:41',
    shadow_2x: '14:10',
    wusta_noon_sunset: null,
    asr_endtime: null,
    ghrub_sunset: '15:10',
    maghrib: '15:15',
    isha: '17:12',
    muntasafallayl_midnight: null,
  };
}

const jamat: MosqueJamat = {
  mosque: '1',
  start_date: '2026-01-01',
  end_date: '2027-12-31',
  fajr: '06:30',
  duhr: '12:45',
  asr: '14:00',
  maghrib: null,
  isha: '18:30',
  fajr_offset: null,
  duhr_offset: null,
  asr_offset: null,
  maghrib_offset: 10,
  isha_offset: null,
  jummah: [
    { id: 1, mosque: '1', jummah: '13:15' },
    { id: 2, mosque: '1', jummah: '14:15' },
  ],
};

const mosque = { asr_method: 'IRN', show_eid: false, eid_prayers: [], jamat, jummah: [] } as unknown as Mosque;

function state(clock: string, iso = '2026-11-23', extra: Partial<TvState> = {}): TvState {
  const [y, m, d] = iso.split('-');
  const key = (offset: number) => {
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d) + offset));
    return `${String(date.getUTCDate()).padStart(2, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${date.getUTCFullYear()}`;
  };
  const build = (offset: number) => buildTvDay(day(key(offset)), day(key(offset + 1)), mosque, [jamat], []);
  return {
    now: osloWallClockToDate(iso, clock),
    yesterday: build(-1),
    today: build(0),
    tomorrow: build(1),
    jummah: jummahInstants(mosque, [jamat], iso),
    ramadanDay: null,
    eidPrayers: [],
    duaUntil: null,
    ...extra,
  };
}

test('jamat follows the fixed column, then adhan plus offset', () => {
  const today = state('10:00').today;
  const clock = (name: string) => today.prayers.find((p) => p.name === name)?.iqamah?.toISOString();
  assert.equal(clock('asr'), osloWallClockToDate('2026-11-23', '14:00').toISOString());
  assert.equal(clock('maghrib'), osloWallClockToDate('2026-11-23', '15:25').toISOString());
});

test('ordinary daytime shows the base screen', () => {
  assert.equal(pickScreen(state('10:00'), only('main')), 'main');
  assert.equal(pickScreen(state('10:00'), only('rad')), 'rad');
  assert.equal(pickScreen(state('10:00'), only('lobby')), 'lobby');
});

test('iqamah countdown starts ten minutes before iqamah', () => {
  assert.equal(pickScreen(state('13:49'), only('main')), 'main');
  assert.equal(pickScreen(state('13:51'), only('main')), 'iqamah');
  assert.equal(pickScreen(state('14:00'), only('main')), 'main');
});

test('plakat never switches away by itself', () => {
  assert.equal(pickScreen(state('13:55'), only('plakat')), 'plakat');
  assert.equal(pickScreen(state('23:00'), only('plakat')), 'plakat');
});

test('Isha lasts until Fajr: night screen from after Isha iqamah until Fajr azan', () => {
  assert.equal(pickScreen(state('18:45'), only('main')), 'main');
  assert.equal(pickScreen(state('19:05'), only('main')), 'hvile');
  assert.equal(pickScreen(state('03:00'), only('main')), 'hvile');
  assert.equal(pickScreen(state('06:10'), only('main')), 'main');
  const late = nowAndNext(state('23:40'));
  assert.equal(late.current?.name, 'isha');
  assert.equal(late.next?.name, 'fajr');
  assert.equal(late.nextIsTomorrow, true);
  const early = nowAndNext(state('03:00'));
  assert.equal(early.current?.name, 'isha');
  assert.equal(early.next?.name, 'fajr');
  assert.equal(early.nextIsTomorrow, false);
});

test('Fajr stops being current when Fajr ends', () => {
  assert.equal(nowAndNext(state('07:00')).current?.name, 'fajr');
  assert.equal(nowAndNext(state('09:00')).current, null);
});

test('Friday shows Jumuah from sunrise until half an hour after the last Jumuah', () => {
  const friday = '2026-11-27';
  assert.equal(pickScreen(state('06:25', friday), only('main')), 'iqamah');
  assert.equal(pickScreen(state('07:00', friday), only('main')), 'main');
  assert.equal(pickScreen(state('09:00', friday), only('main')), 'jumuah');
  assert.equal(pickScreen(state('12:40', friday), only('main')), 'jumuah');
  assert.equal(pickScreen(state('13:55', friday), only('main')), 'iqamah');
  assert.equal(pickScreen(state('14:40', friday), only('main')), 'jumuah');
  assert.equal(pickScreen(state('14:50', friday), only('main')), 'main');
});

test('Ramadan: iftar screen from Asr, taraweeh after Maghrib, night after taraweeh', () => {
  const ramadan = { ramadanDay: 10 };
  assert.equal(pickScreen(state('12:00', '2026-11-23', ramadan), only('main')), 'main');
  assert.equal(pickScreen(state('14:30', '2026-11-23', ramadan), only('main')), 'ramadan');
  assert.equal(pickScreen(state('15:30', '2026-11-23', ramadan), only('main')), 'taraweeh');
  assert.equal(pickScreen(state('20:00', '2026-11-23', ramadan), only('main')), 'taraweeh');
  assert.equal(pickScreen(state('20:20', '2026-11-23', ramadan), only('main')), 'hvile');
});

test('a pressed taraweeh pause shows the dua until it times out', () => {
  const until = osloWallClockToDate('2026-11-23', '19:30');
  assert.equal(pickScreen(state('19:28', '2026-11-23', { ramadanDay: 10, duaUntil: until }), only('main')), 'dua');
  assert.equal(pickScreen(state('19:31', '2026-11-23', { ramadanDay: 10, duaUntil: until }), only('main')), 'taraweeh');
});

test('Eid morning wins until half an hour after the last Eid prayer', () => {
  const eidPrayers = ['08:00', '09:00'].map((time) => osloWallClockToDate('2026-11-23', time));
  assert.equal(pickScreen(state('07:12', '2026-11-23', { eidPrayers }), only('main')), 'eid');
  assert.equal(pickScreen(state('09:25', '2026-11-23', { eidPrayers }), only('main')), 'eid');
  assert.equal(pickScreen(state('09:35', '2026-11-23', { eidPrayers }), only('main')), 'main');
});

test('rotation steps through the chosen screens every n seconds', () => {
  const rotation = { screens: ['lobby', 'plakat'] as BaseScreen[], seconds: 20 };
  const at = (ms: number) => rotationScreen(rotation, new Date(ms));
  assert.equal(at(0), 'lobby');
  assert.equal(at(19_999), 'lobby');
  assert.equal(at(20_000), 'plakat');
  assert.equal(at(40_000), 'lobby');
});

test('auto screens take over a rotation, plakat included', () => {
  const rotation = { screens: ['lobby', 'plakat'] as BaseScreen[], seconds: 20 };
  assert.equal(pickScreen(state('13:55'), rotation), 'iqamah');
  assert.equal(pickScreen(state('23:00'), rotation), 'hvile');
});

test('iqamah lead follows the mosque setting', () => {
  const rotation = { screens: ['main'] as BaseScreen[], seconds: 20, iqamahLead: 5 };
  assert.equal(pickScreen(state('13:51'), rotation), 'main');
  assert.equal(pickScreen(state('13:56'), rotation), 'iqamah');
});

const donation = { number: '12345', url: 'https://qr.vipps.no/28/2/01/031/12345' };
const fixedConfig = { fixed: 'side' as const, fixedText: '', fixedHide: [] as ScreenId[] };

test('the fixed field shows Vipps and the trimmed text', () => {
  assert.deepEqual(fixedFieldOf('main', { ...fixedConfig, fixedText: ' Dugnad lørdag ' }, donation), {
    position: 'side',
    vipps: donation,
    text: 'Dugnad lørdag',
  });
});

test('the fixed field is not drawn when it is off, hidden on the screen or empty', () => {
  assert.equal(fixedFieldOf('main', { ...fixedConfig, fixed: 'off' }, donation), null);
  assert.equal(fixedFieldOf('hvile', { ...fixedConfig, fixedHide: ['hvile'] }, donation), null);
  assert.notEqual(fixedFieldOf('main', { ...fixedConfig, fixedHide: ['hvile'] }, donation), null);
  assert.equal(fixedFieldOf('main', { ...fixedConfig, fixedText: '   ' }, { number: null, url: null }), null);
});

test('the fixed field works with only a text or only a Vipps number', () => {
  assert.deepEqual(fixedFieldOf('main', { ...fixedConfig, fixed: 'bottom', fixedText: 'Hei' }, { number: null, url: null }), {
    position: 'bottom',
    vipps: null,
    text: 'Hei',
  });
  assert.deepEqual(fixedFieldOf('main', fixedConfig, { number: '12345', url: null })?.vipps, { number: '12345', url: null });
});

test('the screen beside the fixed field fills the rest of the stage', () => {
  const side = fixedLayout('side');
  assert.deepEqual([side.width, side.height, side.scale], [1920, 1329, 0.8125]);
  const bottom = fixedLayout('bottom');
  assert.deepEqual([bottom.width, bottom.height, bottom.scale], [2230, 1080, 930 / 1080]);
});

test('a text that fits stays on one page', () => {
  assert.deepEqual(pagesOf('Hei på deg', ['Hei ', 'på deg'], 3), ['Hei på deg']);
});

test('a long text is split evenly between rows without losing anything', () => {
  const text = 'en to tre fire\nfem seks sju';
  assert.deepEqual(pagesOf(text, ['en to ', 'tre fire\n', 'fem seks ', 'sju'], 3), ['en to tre fire', 'fem seks sju']);
  assert.deepEqual(pagesOf(text, ['en to', 'tre fire', 'fem seks', 'sju'], 1), ['en to', 'tre fire', 'fem seks', 'sju']);
  const seven = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const pages = pagesOf(seven.join(' '), seven, 3);
  assert.equal(pages.join(' '), seven.join(' '));
  assert.ok(pages.every((page) => page.split(' ').length <= 3));
});

test('timeline labels that are too close move apart and the others stay', () => {
  const placed = spreadLabels([0, 300, 380, 600], 100);
  assert.deepEqual(placed, [0, 290, 390, 600]);
});

test('a page ends at a natural break when the next page has room', () => {
  const text = 'Første kl 12:30   Andre bønn kl 13:30. Velkommen';
  assert.deepEqual(pagesOf(text, ['Første kl ', '12:30   Andre ', 'bønn kl 13:30. ', 'Velkommen'], 3), ['Første kl 12:30', 'Andre bønn kl 13:30. Velkommen']);
});

test('dark mode runs from maghrib azan until fajr ends', () => {
  assert.equal(isDark(state('15:14')), false);
  assert.equal(isDark(state('15:15')), true);
  assert.equal(isDark(state('23:30')), true);
  assert.equal(isDark(state('02:00')), true);
  assert.equal(isDark(state('08:22')), true);
  assert.equal(isDark(state('08:23')), false);
});

test('prayers that have passed are done, the current one is not', () => {
  const done = (clock: string) => {
    const at = state(clock);
    const { current } = nowAndNext(at);
    return at.today.prayers.filter((entry) => isDone(entry, at.now, current?.name)).map((entry) => entry.name);
  };
  assert.deepEqual(done('05:00'), []);
  assert.deepEqual(done('07:00'), []);
  assert.deepEqual(done('09:00'), ['fajr', 'fajr_endtime']);
  assert.deepEqual(done('13:50'), ['fajr', 'fajr_endtime', 'duhr']);
  assert.deepEqual(done('18:00'), ['fajr', 'fajr_endtime', 'duhr', 'asr', 'maghrib']);
});

test('the countdown goes to iqamah first, then to the next azan', () => {
  const waiting = countdownOf(state('13:51'));
  assert.equal(waiting?.label, 'Iqamah om');
  assert.equal(waiting?.left, '09:00');
  assert.ok(Math.abs((waiting?.progress ?? 0) - 10 / 19) < 0.001);
  const after = countdownOf(state('14:15'));
  assert.equal(after?.label, 'Maghrib om');
  assert.equal(after?.left, '01:00:00');
  const morning = countdownOf(state('08:23'));
  assert.equal(morning?.label, 'Azan om');
  assert.equal(morning?.left, '03:53:00');
  assert.equal(morning?.progress, 0);
});

test('the countdown after isha runs across midnight to fajr', () => {
  assert.equal(countdownOf(state('23:05'))?.left, '07:00:00');
  const night = countdownOf(state('01:05'));
  assert.equal(night?.label, 'Fajr om');
  assert.equal(night?.left, '05:00:00');
  assert.ok((night?.progress ?? 0) > 0.5);
});
