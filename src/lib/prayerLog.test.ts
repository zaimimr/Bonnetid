import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  carriedPrayer,
  exemptMarks,
  exemptOn,
  isDue,
  isMarked,
  mergePrayerLogs,
  parsePrayerLog,
  prayerLogKey,
  prayerRowMark,
  statusOf,
  trackerRowState,
  trackerRowTappable,
  weekColumns,
  type PrayerLog,
} from './prayerLog.ts';
import { findNextPrayer, type PrayerEntry } from './prayerSchedule.ts';
import { zonedDateKey } from './time.ts';

const NOW = new Date('2027-01-06T13:00:00Z');

function entry(name: string, iso: string): PrayerEntry {
  return { name, label: name, isPrayer: true, date: new Date(iso) } as unknown as PrayerEntry;
}

const TODAY = [
  entry('fajr', '2027-01-06T06:00:00Z'),
  entry('duhr', '2027-01-06T11:30:00Z'),
  entry('asr', '2027-01-06T12:45:00Z'),
  entry('maghrib', '2027-01-06T14:50:00Z'),
  entry('isha', '2027-01-06T17:10:00Z'),
];

test('exempt mode marks every past day and only the started prayers of today', () => {
  const marks = exemptMarks({}, '2027-01-04', '2027-01-06', TODAY, NOW);
  assert.deepEqual(Object.keys(marks).sort(), [
    '2027-01-04|asr',
    '2027-01-04|duhr',
    '2027-01-04|fajr',
    '2027-01-04|isha',
    '2027-01-04|maghrib',
    '2027-01-05|asr',
    '2027-01-05|duhr',
    '2027-01-05|fajr',
    '2027-01-05|isha',
    '2027-01-05|maghrib',
    '2027-01-06|asr',
    '2027-01-06|duhr',
    '2027-01-06|fajr',
  ]);
  assert.ok(Object.values(marks).every((mark) => mark.status === 'exempt' && mark.at === NOW.getTime()));
});

test('exempt mode leaves prayed and skipped marks alone and fills cleared ones', () => {
  const log: PrayerLog = {
    [prayerLogKey('2027-01-06', 'fajr')]: { status: 'prayed', at: 1 },
    [prayerLogKey('2027-01-06', 'duhr')]: { status: 'skipped', at: 2 },
    [prayerLogKey('2027-01-06', 'asr')]: { status: null, at: 3 },
  };
  const marks = exemptMarks(log, '2027-01-06', '2027-01-06', TODAY, NOW);
  assert.deepEqual(Object.keys(marks), ['2027-01-06|asr']);
  const merged = mergePrayerLogs(log, marks);
  assert.equal(statusOf(merged, '2027-01-06', 'fajr'), 'prayed');
  assert.equal(statusOf(merged, '2027-01-06', 'asr'), 'exempt');
});

test('exempt mode writes nothing once the days are filled, before the schedule loads or for a future start', () => {
  const marks = exemptMarks({}, '2027-01-05', '2027-01-06', TODAY, NOW);
  assert.deepEqual(exemptMarks(marks, '2027-01-05', '2027-01-06', TODAY, NOW), {});
  assert.deepEqual(exemptMarks({}, '2027-01-06', '2027-01-06', [], NOW), {});
  assert.deepEqual(exemptMarks({}, '2027-01-07', '2027-01-06', TODAY, NOW), {});
});

test('exempt mode never reaches further back than the log is kept', () => {
  const marks = exemptMarks({}, '2026-01-01', '2027-01-06', [], NOW, 3);
  const days = [...new Set(Object.keys(marks).map((key) => key.split('|')[0]))].sort();
  assert.deepEqual(days, ['2027-01-04', '2027-01-05']);
});

test('exempt mode crosses month and year ends', () => {
  const marks = exemptMarks({}, '2026-12-30', '2027-01-01', [], new Date('2027-01-01T13:00:00Z'));
  const days = [...new Set(Object.keys(marks).map((key) => key.split('|')[0]))].sort();
  assert.deepEqual(days, ['2026-12-30', '2026-12-31']);
});

test('an exempt prayer is not missed, not marked and survives the stored log', () => {
  const log = exemptMarks({}, '2027-01-05', '2027-01-06', TODAY, NOW);
  assert.equal(isMarked(log, '2027-01-05', 'fajr'), false);
  assert.equal(isMarked({ 'd|fajr': { status: 'prayed', at: 1 } }, 'd', 'fajr'), true);
  assert.equal(isMarked({ 'd|fajr': { status: 'skipped', at: 1 } }, 'd', 'fajr'), true);
  assert.deepEqual(parsePrayerLog(JSON.stringify(log)), log);

  const [yesterday, today] = weekColumns(['2027-01-05', '2027-01-06'], '2027-01-06', TODAY, log, NOW);
  assert.ok(yesterday.cells.every((cell) => !isDue(cell)));
  assert.deepEqual(today.cells.map(isDue), [false, false, false, false, false]);

  const plain = weekColumns(['2027-01-05'], '2027-01-06', TODAY, {}, NOW)[0];
  assert.ok(plain.cells.every(isDue));
});

test('today shows as exempt in the week before any prayer has started', () => {
  const early = new Date(TODAY[0].date.getTime() - 60 * 60 * 1000);
  const [yesterday, today] = weekColumns(
    ['2027-01-05', '2027-01-06'],
    '2027-01-06',
    TODAY,
    { '2027-01-06|fajr': { status: 'prayed', at: 1 } },
    early,
    '2027-01-06',
  );
  assert.deepEqual(yesterday.cells.map((cell) => cell.status), [null, null, null, null, null]);
  assert.deepEqual(today.cells.map((cell) => cell.status), ['prayed', 'exempt', 'exempt', 'exempt', 'exempt']);
  const off = weekColumns(['2027-01-06'], '2027-01-06', TODAY, {}, early)[0];
  assert.ok(off.cells.every((cell) => cell.status === null));
});

test('a status this version does not know is dropped, not kept as a mark', () => {
  assert.deepEqual(parsePrayerLog('{"2027-01-05|fajr":{"status":"later","at":1}}'), {});
});

test('a tracker row is prayed, open, exempt or upcoming', () => {
  assert.equal(trackerRowState('prayed', true, false), 'prayed');
  assert.equal(trackerRowState(null, true, false), 'open');
  assert.equal(trackerRowState('skipped', true, false), 'open');
  assert.equal(trackerRowState(null, false, false), 'upcoming');
  assert.equal(trackerRowState('exempt', true, false), 'exempt');
  assert.equal(trackerRowState(null, true, true), 'exempt');
  assert.equal(trackerRowState(null, false, true), 'exempt');
  assert.equal(trackerRowState('prayed', true, true), 'prayed');
});

test('one tap marks every started prayer except while exempt mode covers the day', () => {
  assert.equal(trackerRowTappable('open', false), true);
  assert.equal(trackerRowTappable('prayed', false), true);
  assert.equal(trackerRowTappable('exempt', false), true);
  assert.equal(trackerRowTappable('upcoming', false), false);
  assert.equal(trackerRowTappable('open', true), false);
  assert.equal(trackerRowTappable('prayed', true), false);
  assert.equal(trackerRowTappable('exempt', true), false);
});

test('exempt mode covers the day it started and every day after', () => {
  assert.equal(exemptOn(null, '2027-01-06'), false);
  assert.equal(exemptOn('2027-01-06', '2027-01-05'), false);
  assert.equal(exemptOn('2027-01-06', '2027-01-06'), true);
  assert.equal(exemptOn('2027-01-06', '2027-01-09'), true);
});

test('after midnight the current Isha is marked on the previous Oslo day', () => {
  const yesterday = [
    entry('maghrib', '2026-12-29T14:24:00Z'),
    { ...entry('isha', '2026-12-29T16:38:00Z'), time: '17:38', end: { date: new Date('2026-12-30T05:52:00Z') } },
  ] as PrayerEntry[];
  const today = [
    entry('fajr', '2026-12-30T05:52:00Z'),
    entry('duhr', '2026-12-30T11:25:00Z'),
    entry('isha', '2026-12-30T16:39:00Z'),
  ];
  const night = new Date('2026-12-29T23:30:00Z');
  const todayIso = zonedDateKey(night, 'oslo');
  assert.equal(todayIso, '2026-12-30');

  const current = findNextPrayer(today, [], night, yesterday)?.current;
  const carried = carriedPrayer(current, today, todayIso);
  assert.deepEqual(carried, { name: 'isha', isoDate: '2026-12-29', label: 'isha', time: '17:38' });

  const log: PrayerLog = { [prayerLogKey('2026-12-29', 'isha')]: { status: 'prayed', at: night.getTime() } };
  assert.deepEqual(prayerRowMark(log, todayIso, today[2], night), { prayed: false, markable: false });
  assert.deepEqual(prayerRowMark(log, todayIso, today[0], night), { prayed: false, markable: false });
  const evening = new Date('2026-12-30T17:00:00Z');
  assert.deepEqual(prayerRowMark(log, todayIso, today[2], evening), { prayed: false, markable: true });
  const tonight: PrayerLog = { [prayerLogKey(todayIso, 'isha')]: { status: 'prayed', at: evening.getTime() } };
  assert.deepEqual(prayerRowMark(tonight, todayIso, today[2], evening), { prayed: true, markable: true });
  assert.deepEqual(prayerRowMark(tonight, undefined, today[2], evening), { prayed: false, markable: false });
  assert.equal(prayerRowMark(log, todayIso, { ...today[0], isPrayer: false }, evening).markable, false);

  const morning = new Date('2026-12-30T06:00:00Z');
  const afterFajr = findNextPrayer(today, [], morning, yesterday)?.current;
  assert.equal(afterFajr?.name, 'fajr');
  assert.equal(carriedPrayer(afterFajr, today, zonedDateKey(morning, 'oslo')), null);
  assert.equal(carriedPrayer(null, today, todayIso), null);
  assert.equal(carriedPrayer(yesterday[1], today, '2027-01-01')?.isoDate, '2026-12-31');
});
