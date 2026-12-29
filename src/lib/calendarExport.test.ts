import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PrayerDay } from '../api/types.ts';
import {
  buildCalendarFile,
  calendarDates,
  calendarEvents,
  calendarFileName,
  calendarMonths,
  type CalendarDay,
} from './calendarExport.ts';
import { adhanTimesFromSchedule, buildDaySchedule, jamatTimesForDate } from './prayerSchedule.ts';
import { osloWallClockToDate } from './time.ts';

function row(date: string): PrayerDay {
  return {
    location: 'NO0301',
    date,
    kommune: null,
    hijri_date: '1-1-1448',
    fajr: '04:10',
    fajr_endtime: '06:40',
    shuruq_sunrise: null,
    istiwa_noon: null,
    duhr: '13:25',
    asr: '16:30',
    shadow_1x: null,
    shadow_2x: null,
    wusta_noon_sunset: null,
    asr_endtime: null,
    ghrub_sunset: null,
    maghrib: '19:50',
    isha: '21:40',
    muntasafallayl_midnight: null,
  };
}

const jamat = {
  start_date: '2027-03-01',
  end_date: '2027-03-31',
  fajr: '06:30',
  duhr: null,
  asr: null,
  maghrib: null,
  isha: '22:00',
  maghrib_offset: 5,
};

function calendarDay(isoDate: string, withJamat: boolean, jummah: { jummah: string }[] = []): CalendarDay {
  const [year, month, date] = isoDate.split('-');
  const schedule = buildDaySchedule(row(`${date}-${month}-${year}`), new Date(Number(year), Number(month) - 1, Number(date)), 'irn');
  const times = jamatTimesForDate(withJamat ? jamat : null, isoDate, adhanTimesFromSchedule(schedule), jummah);
  return {
    isoDate,
    prayers: schedule
      .filter((entry) => entry.isPrayer)
      .map((entry) => ({
        name: entry.name,
        label: entry.name,
        jamatLabel: entry.name === 'duhr' && jummah.length > 0 ? 'Jumuah' : undefined,
        at: entry.date,
        jamat: times[entry.name],
      })),
  };
}

const generatedAt = new Date('2027-03-20T10:00:00Z');

function starts(file: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const block of file.split('BEGIN:VEVENT').slice(1)) {
    const uid = /UID:(.+)\r\n/.exec(block)?.[1] ?? '';
    result[uid] = /DTSTART:(.+)\r\n/.exec(block)?.[1] ?? '';
  }
  return result;
}

test('jamat events, and adhan for prayers without jamat, are written as UTC instants on both sides of the spring clock change', () => {
  const { kind, events } = calendarEvents([calendarDay('2027-03-27', true), calendarDay('2027-03-28', true)]);
  assert.equal(kind, 'jamat');
  const file = buildCalendarFile({ name: 'Al-Noor', scope: 'mosque-971258470', events, generatedAt });
  assert.deepEqual(starts(file), {
    '2027-03-27-fajr-mosque-971258470@bonnetid.no': '20270327T053000Z',
    '2027-03-27-duhr-mosque-971258470@bonnetid.no': '20270327T122500Z',
    '2027-03-27-asr-mosque-971258470@bonnetid.no': '20270327T153000Z',
    '2027-03-27-maghrib-mosque-971258470@bonnetid.no': '20270327T185500Z',
    '2027-03-27-isha-mosque-971258470@bonnetid.no': '20270327T210000Z',
    '2027-03-28-fajr-mosque-971258470@bonnetid.no': '20270328T043000Z',
    '2027-03-28-duhr-mosque-971258470@bonnetid.no': '20270328T112500Z',
    '2027-03-28-asr-mosque-971258470@bonnetid.no': '20270328T143000Z',
    '2027-03-28-maghrib-mosque-971258470@bonnetid.no': '20270328T175500Z',
    '2027-03-28-isha-mosque-971258470@bonnetid.no': '20270328T200000Z',
  });
});

test('the autumn clock change moves the UTC instant the other way', () => {
  const autumn = { ...jamat, start_date: '2026-10-01', end_date: '2026-10-31' };
  const days = ['2026-10-24', '2026-10-25'].map((isoDate): CalendarDay => ({
    isoDate,
    prayers: [
      {
        name: 'fajr',
        label: 'Fajr',
        at: osloWallClockToDate(isoDate, '05:30'),
        jamat: jamatTimesForDate(autumn, isoDate).fajr,
      },
    ],
  }));
  const file = buildCalendarFile({ name: 'x', scope: 's', events: calendarEvents(days).events, generatedAt });
  assert.deepEqual(Object.values(starts(file)), ['20261024T043000Z', '20261025T053000Z']);
});

test('a mosque without jamat times falls back to the adhan times of every prayer', () => {
  const { kind, events } = calendarEvents([calendarDay('2027-03-27', false)]);
  assert.equal(kind, 'adhan');
  assert.deepEqual(
    events.map((event) => `${event.key} ${event.start.toISOString().slice(11, 16)}`),
    [
      '2027-03-27-fajr 03:10',
      '2027-03-27-duhr 12:25',
      '2027-03-27-asr 15:30',
      '2027-03-27-maghrib 18:50',
      '2027-03-27-isha 20:40',
    ],
  );
});

test('Friday carries the Jumuah time and label in place of Dhuhr', () => {
  const { events } = calendarEvents([calendarDay('2027-03-26', true, [{ jummah: '13:30' }])]);
  const friday = events.find((event) => event.key === '2027-03-26-duhr');
  assert.equal(friday?.summary, 'Jumuah');
  assert.equal(friday?.start.toISOString(), '2027-03-26T12:30:00.000Z');
});

test('UIDs and event content stay the same between two exports', () => {
  const { events } = calendarEvents([calendarDay('2027-03-27', true)]);
  const strip = (file: string) => file.replace(/DTSTAMP:.+\r\n/g, '');
  const first = buildCalendarFile({ name: 'Al-Noor', scope: 'mosque-1', events, generatedAt });
  const second = buildCalendarFile({
    name: 'Al-Noor',
    scope: 'mosque-1',
    events,
    generatedAt: new Date('2027-03-25T08:00:00Z'),
  });
  assert.notEqual(first, second);
  assert.equal(strip(first), strip(second));
});

test('the file follows the iCalendar line rules', () => {
  const longName = 'Det Islamske Forbundet, Rabita; مسجد الرابطة في أوسلو\nCalmeyers gate 8, 0183 Oslo, Norge og enda litt mer tekst';
  const file = buildCalendarFile({
    name: longName,
    scope: 'mosque 1/2',
    place: longName,
    events: [{ key: '2027-03-27-fajr', summary: 'Fajr', start: new Date('2027-03-27T05:30:00Z') }],
    generatedAt,
  });
  assert.ok(file.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(file.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
  assert.equal(file.replace(/\r\n/g, '').includes('\n'), false);
  for (const line of file.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, line);
  }
  const unfolded = file.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('LOCATION:Det Islamske Forbundet\\, Rabita\\; مسجد الرابطة في أوسلو\\nCalmeyers gate 8\\, 0183 Oslo\\, Norge'));
  assert.ok(unfolded.includes('UID:2027-03-27-fajr-mosque12@bonnetid.no'));
  assert.ok(unfolded.includes('DTSTART:20270327T053000Z\r\nDTEND:20270327T054500Z'));
  assert.ok(unfolded.includes('DTSTAMP:20270320T100000Z'));
});

test('events with an unreadable time are left out', () => {
  const { events } = calendarEvents([
    { isoDate: '2027-03-27', prayers: [{ name: 'fajr', label: 'Fajr', at: new Date(NaN) }] },
  ]);
  assert.deepEqual(events, []);
  const file = buildCalendarFile({
    name: 'x',
    scope: 's',
    events: [{ key: 'k', summary: 's', start: new Date(NaN) }],
    generatedAt,
  });
  assert.equal(file.includes('VEVENT'), false);
});

test('file names are plain ASCII', () => {
  assert.equal(calendarFileName('Al-Noor Islamic Centre'), 'al-noor-islamic-centre.ics');
  assert.equal(calendarFileName('مسجد'), 'bonnetid.ics');
  assert.equal(calendarFileName('Bønn og Lærdom Åsen'), 'bonn-og-laerdom-asen.ics');
  assert.equal(calendarFileName('Moskéen i Tromsø'), 'moskeen-i-tromso.ics');
});

test('every month the 30 days touch is loaded, also a short February in between', () => {
  assert.deepEqual(calendarMonths(new Date(2027, 0, 31, 9)), [
    { year: 2027, month: 1 },
    { year: 2027, month: 2 },
    { year: 2027, month: 3 },
  ]);
  assert.deepEqual(calendarMonths(new Date(2026, 11, 28, 23, 30)), [
    { year: 2026, month: 12 },
    { year: 2027, month: 1 },
  ]);
  assert.deepEqual(calendarMonths(new Date(2027, 5, 1, 0, 5)), [{ year: 2027, month: 6 }]);
  assert.deepEqual(calendarMonths(new Date(2028, 0, 31, 9)), [
    { year: 2028, month: 1 },
    { year: 2028, month: 2 },
  ]);
});

test('the 30 days are 30 different calendar days across both clock changes', () => {
  for (const start of [new Date(2027, 2, 10, 23, 45), new Date(2027, 9, 15, 0, 10), new Date(2027, 0, 31, 9)]) {
    const dates = calendarDates(start);
    const keys = new Set(dates.map((date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`));
    assert.equal(dates.length, 30);
    assert.equal(keys.size, 30);
    assert.equal(dates[0].getDate(), start.getDate());
    assert.equal(dates[1].getTime() > dates[0].getTime(), true);
  }
});

test('a day after the jamat period ends gets the adhan times, marked as adhan', () => {
  const at = osloWallClockToDate('2027-03-27', '05:00');
  const later = osloWallClockToDate('2027-03-28', '05:00');
  const { kind, events } = calendarEvents([
    { isoDate: '2027-03-27', prayers: [{ name: 'fajr', label: 'Fajr', adhanLabel: 'Fajr · Adhan', at, jamat: '05:30' }] },
    { isoDate: '2027-03-28', prayers: [{ name: 'fajr', label: 'Fajr', adhanLabel: 'Fajr · Adhan', at: later, jamat: null }] },
  ]);
  assert.equal(kind, 'jamat');
  assert.deepEqual(
    events.map((event) => event.summary),
    ['Fajr', 'Fajr · Adhan'],
  );
  assert.equal(events[1].start.getTime(), later.getTime());
});
