import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Mosque, MosqueJamat } from '../api/types.ts';
import {
  jamatTimesForDate,
  mosqueFixedJamatTimes,
  mosqueHasJamatForDate,
  mosqueJamatForDate,
  mosqueJummahForDate,
} from './prayerSchedule.ts';
import { osloTimeToLocalClock } from './time.ts';

function period(start: string, end: string, duhr: string, jummah: string[] = []): MosqueJamat {
  return {
    mosque: '971258470',
    start_date: start,
    end_date: end,
    fajr: '06:30',
    duhr,
    asr: null,
    maghrib: null,
    isha: null,
    fajr_offset: null,
    duhr_offset: null,
    asr_offset: null,
    maghrib_offset: null,
    isha_offset: null,
    jummah: jummah.map((time, id) => ({ id, mosque: '971258470', jummah: time })),
  };
}

const lastWeek = period('2026-10-16', '2026-10-24', '14:30', ['14:30']);
const thisWeek = period('2026-10-25', '2026-10-29', '13:30', ['13:30']);
const cached = { jamat: lastWeek } as unknown as Mosque;

test('mosqueJamatForDate picks the period for the date, not the cached one', () => {
  const { jamat, jummah } = mosqueJamatForDate(cached, [lastWeek, thisWeek], '2026-10-25');
  assert.equal(jamat?.duhr, '13:30');
  assert.deepEqual(
    jummah.map((entry) => entry.jummah),
    ['13:30'],
  );
});

test('mosqueJamatForDate falls back to the mosque before periods load', () => {
  assert.equal(mosqueJamatForDate(cached, undefined, '2026-10-20').jamat?.duhr, '14:30');
});

test('jamatTimesForDate keeps fixed times when the offset is 0 and adds non-zero offsets to adhan', () => {
  const jamat = {
    ...thisWeek,
    asr: '14:50',
    fajr_offset: 0,
    duhr_offset: 0,
    asr_offset: 0,
    maghrib_offset: 1,
    isha_offset: 10,
  };
  const adhan = { fajr: '05:17', duhr: '12:07', asr: '14:42', maghrib: '16:46', isha: '18:37' };
  assert.deepEqual(jamatTimesForDate(jamat, '2026-10-25', adhan), {
    fajr: osloTimeToLocalClock('2026-10-25', '06:30'),
    duhr: osloTimeToLocalClock('2026-10-25', '13:30'),
    asr: osloTimeToLocalClock('2026-10-25', '14:50'),
    maghrib: '16:47',
    isha: '18:47',
  });
});

test('jamatTimesForDate uses the adhan time for a 0 offset without a fixed time', () => {
  const jamat = { ...thisWeek, maghrib_offset: 0 };
  assert.equal(jamatTimesForDate(jamat, '2026-10-25', { maghrib: '16:46' }).maghrib, '16:46');
});

test('jamatTimesForDate follows the bonnetider.eu rule for every fixed and offset combination', () => {
  const adhan = { maghrib: '16:46' };
  const fixed = osloTimeToLocalClock('2026-10-25', '17:00') ?? undefined;
  const cases: [string | null, number | null, string | undefined][] = [
    ['17:00', null, fixed],
    ['17:00', 0, fixed],
    ['17:00', 5, fixed],
    [null, 5, '16:51'],
    [null, 0, '16:46'],
    [null, null, undefined],
  ];
  for (const [maghrib, maghrib_offset, expected] of cases) {
    const jamat = { ...thisWeek, maghrib, maghrib_offset };
    assert.equal(
      jamatTimesForDate(jamat, '2026-10-25', adhan).maghrib,
      expected,
      `fixed ${maghrib}, offset ${maghrib_offset}`,
    );
  }
});

const times = (jummah: { jummah: string }[]) => jummah.map((entry) => entry.jummah);

test('Jumuah shows on the first and last day of its period', () => {
  assert.deepEqual(times(mosqueJummahForDate(cached, undefined, '2026-10-16')), ['14:30']);
  assert.deepEqual(times(mosqueJummahForDate(cached, undefined, '2026-10-24')), ['14:30']);
});

test('Jumuah from a period that ended yesterday is not shown', () => {
  assert.deepEqual(mosqueJummahForDate(cached, undefined, '2026-10-25'), []);
  assert.deepEqual(mosqueJummahForDate(cached, [lastWeek], '2026-10-25'), []);
  assert.deepEqual(mosqueJamatForDate(cached, [lastWeek], '2026-10-25').jummah, []);
});

test('Jumuah from a period that starts tomorrow is not shown', () => {
  const upcoming = { jamat: thisWeek } as unknown as Mosque;
  assert.deepEqual(mosqueJummahForDate(upcoming, undefined, '2026-10-24'), []);
  assert.deepEqual(mosqueJummahForDate(undefined, [thisWeek], '2026-10-24'), []);
});

test('Jumuah from a period with an open end or an open start is shown', () => {
  const openEnd = { ...thisWeek, end_date: null };
  const openStart = { ...thisWeek, start_date: null };
  assert.deepEqual(times(mosqueJummahForDate(undefined, [openEnd], '2027-06-04')), ['13:30']);
  assert.deepEqual(mosqueJummahForDate(undefined, [openEnd], '2026-10-24'), []);
  assert.deepEqual(times(mosqueJummahForDate(undefined, [openStart], '2026-01-02')), ['13:30']);
  assert.deepEqual(mosqueJummahForDate(undefined, [openStart], '2026-10-30'), []);
});

test('a mosque list cached while the period ran shows no Jumuah when read days later', () => {
  assert.deepEqual(times(mosqueJummahForDate(cached, undefined, '2026-10-23')), ['14:30']);
  assert.deepEqual(mosqueJummahForDate(cached, undefined, '2026-10-28'), []);
});

test('Jumuah rows the cache still holds outside a period are ignored', () => {
  const legacy = { jamat: null, jummah: lastWeek.jummah } as unknown as Mosque;
  assert.deepEqual(mosqueJummahForDate(legacy, undefined, '2026-10-20'), []);
  assert.deepEqual(mosqueJamatForDate(legacy, [], '2026-10-20').jummah, []);
});

test('a period without Jumuah rows shows none, even when another period has them', () => {
  const noFriday = period('2026-10-30', '2026-11-05', '13:00');
  assert.deepEqual(mosqueJummahForDate(cached, [lastWeek, noFriday], '2026-10-30'), []);
});

test('hiding Jumuah leaves the jamat times of the cached period alone', () => {
  const { jamat, jummah } = mosqueJamatForDate(cached, undefined, '2026-10-25');
  assert.equal(jamat?.duhr, '14:30');
  assert.deepEqual(jummah, []);
});

function listed(jamat: MosqueJamat): Mosque {
  return { jamat } as unknown as Mosque;
}

const emptyPeriod: MosqueJamat = {
  ...period('2026-10-20', '2026-10-30', '13:30', ['13:30']),
  fajr: null,
  duhr: null,
};

test('mosqueHasJamatForDate is true inside a period with a jamat time', () => {
  const mosque = listed(period('2026-10-20', '2026-10-30', '13:30'));
  assert.equal(mosqueHasJamatForDate(mosque, undefined, '2026-10-20'), true);
  assert.equal(mosqueHasJamatForDate(mosque, undefined, '2026-10-25'), true);
  assert.equal(mosqueHasJamatForDate(mosque, undefined, '2026-10-30'), true);
});

test('mosqueHasJamatForDate is false when the period ended yesterday', () => {
  const mosque = listed(period('2026-10-16', '2026-10-24', '14:30'));
  assert.equal(mosqueHasJamatForDate(mosque, undefined, '2026-10-25'), false);
});

test('mosqueHasJamatForDate is false when the period starts tomorrow', () => {
  const mosque = listed(period('2026-10-26', '2026-10-30', '14:30'));
  assert.equal(mosqueHasJamatForDate(mosque, undefined, '2026-10-25'), false);
});

test('mosqueHasJamatForDate is false when every time and offset is empty', () => {
  assert.equal(mosqueHasJamatForDate(listed(emptyPeriod), undefined, '2026-10-25'), false);
});

test('mosqueHasJamatForDate counts offsets alone, zero included', () => {
  assert.equal(
    mosqueHasJamatForDate(listed({ ...emptyPeriod, maghrib_offset: 5 }), undefined, '2026-10-25'),
    true,
  );
  assert.equal(
    mosqueHasJamatForDate(listed({ ...emptyPeriod, maghrib_offset: 0 }), undefined, '2026-10-25'),
    true,
  );
});

test('mosqueHasJamatForDate is false without a mosque or a period', () => {
  assert.equal(mosqueHasJamatForDate(undefined, undefined, '2026-10-25'), false);
  assert.equal(mosqueHasJamatForDate({ jamat: null }, undefined, '2026-10-25'), false);
});

test('mosqueHasJamatForDate prefers the fetched period over the cached one', () => {
  const stale = listed(lastWeek);
  assert.equal(mosqueHasJamatForDate(stale, [thisWeek], '2026-10-25'), true);
  assert.equal(mosqueHasJamatForDate(stale, [lastWeek], '2026-10-25'), false);
});

test('mosqueFixedJamatTimes lists the five times only when all are fixed and valid today', () => {
  const full = {
    ...emptyPeriod,
    fajr: '07:30',
    duhr: '13:00',
    asr: '13:40',
    maghrib: '15:26',
    isha: '18:15',
  };
  assert.deepEqual(mosqueFixedJamatTimes(listed(full), undefined, '2026-10-25'), [
    '07:30',
    '13:00',
    '13:40',
    '15:26',
    '18:15',
  ]);
  assert.equal(
    mosqueFixedJamatTimes(listed({ ...full, maghrib: null, maghrib_offset: 5 }), undefined, '2026-10-25'),
    null,
  );
  assert.equal(mosqueFixedJamatTimes(listed({ ...full, isha: '00:00' }), undefined, '2026-10-25'), null);
  assert.equal(mosqueFixedJamatTimes(listed(lastWeek), undefined, '2026-10-25'), null);
  assert.equal(mosqueFixedJamatTimes(undefined, undefined, '2026-10-25'), null);
});
