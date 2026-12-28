import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_HANDOFF_LENGTH,
  MAX_SHARED_HANDOFF_LENGTH,
  buildHandoffPayload,
  buildSharedHandoff,
  readSharedHandoff,
  handoffPlaces,
  handoffStage,
  newAppIsLive,
  readHandoffPayload,
} from './handoff.ts';

const settings = {
  state: {
    location: { iso: 'NO0301', name: 'Oslo', mode: 'norway' },
    mosque: { orgNr: '971258470', name: 'Al-Noor' },
    notificationsEnabled: true,
    supportTicketId: 'ticket',
    supportSessionId: 'session',
    handoffSent: true,
  },
  version: 9,
};

const prayerLog = {
  state: {
    log: {
      '2026-12-09|fajr': { status: 'prayed', at: 1 },
      broken: { status: 'nope', at: 'x' },
    },
  },
  version: 1,
};

const tasbih = { state: { totals: { subhanallah: 33 } }, version: 2 };

function stored() {
  return {
    'bonnetid-settings': JSON.stringify(settings),
    'bonnetid-prayer-log': JSON.stringify(prayerLog),
    'bonnetid-tasbih': JSON.stringify(tasbih),
  };
}

test('buildHandoffPayload drops support ids and the sent flag', () => {
  const payload = buildHandoffPayload(stored());
  const state = JSON.parse(payload['bonnetid-settings']!).state;
  assert.equal(state.supportTicketId, undefined);
  assert.equal(state.supportSessionId, undefined);
  assert.equal(state.handoffSent, undefined);
  assert.equal(state.notificationsEnabled, true);
  assert.deepEqual(state.location, settings.state.location);
});

test('buildHandoffPayload keeps only valid prayer log entries', () => {
  const payload = buildHandoffPayload(stored());
  const log = JSON.parse(payload['bonnetid-prayer-log']!).state.log;
  assert.deepEqual(Object.keys(log), ['2026-12-09|fajr']);
});

test('buildHandoffPayload carries tasbih as stored', () => {
  const payload = buildHandoffPayload(stored());
  assert.deepEqual(JSON.parse(payload['bonnetid-tasbih']!), tasbih);
});

test('buildHandoffPayload skips missing and malformed stores', () => {
  const payload = buildHandoffPayload({
    'bonnetid-settings': JSON.stringify(settings),
    'bonnetid-prayer-log': 'not json',
    'bonnetid-tasbih': null,
  });
  assert.deepEqual(Object.keys(payload), ['bonnetid-settings']);
});

test('readHandoffPayload round-trips a payload', () => {
  const payload = buildHandoffPayload(stored());
  assert.deepEqual(readHandoffPayload(JSON.stringify(payload)), payload);
});

test('readHandoffPayload ignores unknown keys', () => {
  const payload = { ...buildHandoffPayload(stored()), 'other-store': '{"state":{},"version":1}' };
  const read = readHandoffPayload(JSON.stringify(payload));
  assert.ok(read);
  assert.equal('other-store' in read, false);
});

test('readHandoffPayload rejects payloads without settings', () => {
  const { 'bonnetid-settings': _settings, ...rest } = buildHandoffPayload(stored());
  assert.equal(readHandoffPayload(JSON.stringify(rest)), null);
});

test('readHandoffPayload rejects garbage and oversized input', () => {
  assert.equal(readHandoffPayload('nope'), null);
  assert.equal(readHandoffPayload('[]'), null);
  assert.equal(readHandoffPayload('x'.repeat(MAX_HANDOFF_LENGTH + 1)), null);
});

test('readHandoffPayload drops a location without the fields screens rely on', () => {
  const bad = { ...settings, state: { ...settings.state, location: { iso: 301 }, mosque: 'Al-Noor' } };
  const read = readHandoffPayload(JSON.stringify({ 'bonnetid-settings': JSON.stringify(bad) }));
  const state = JSON.parse(read!['bonnetid-settings']!).state;
  assert.equal('location' in state, false);
  assert.equal('mosque' in state, false);
});

test('readHandoffPayload keeps a valid Jumuah mosque and drops a malformed one', () => {
  const read = (jumuahMosque: unknown) => {
    const sent = { ...settings, state: { ...settings.state, jumuahMosque } };
    const payload = readHandoffPayload(JSON.stringify({ 'bonnetid-settings': JSON.stringify(sent) }));
    return JSON.parse(payload!['bonnetid-settings']!).state;
  };
  const rabita = { orgNr: '983527123', name: 'Rabita' };
  assert.deepEqual(read(rabita).jumuahMosque, rabita);
  assert.equal(read(null).jumuahMosque, null);
  assert.equal('jumuahMosque' in read({ orgNr: 983527123 }), false);
  assert.equal('jumuahMosque' in read('Rabita'), false);
});

test('handoffPlaces lists location then mosque', () => {
  assert.deepEqual(handoffPlaces(buildHandoffPayload(stored())), ['Oslo', 'Al-Noor']);
  assert.deepEqual(handoffPlaces({}), []);
});

test('handoffStage is off until PostHog says the flag is on', () => {
  assert.equal(handoffStage(undefined), null);
  assert.equal(handoffStage({ enabled: false }), null);
  assert.equal(handoffStage({ enabled: false, variant: 'lock' }), null);
});

test('handoffStage reads the lock variant and treats every other on value as a nudge', () => {
  assert.equal(handoffStage({ enabled: true, variant: 'lock' }), 'lock');
  assert.equal(handoffStage({ enabled: true, variant: 'nudge' }), 'nudge');
  assert.equal(handoffStage({ enabled: true }), 'nudge');
});

function onboarded(extra: Record<string, unknown> = {}) {
  return {
    ...stored(),
    'bonnetid-settings': JSON.stringify({
      ...settings,
      state: { ...settings.state, onboardingDone: true, ...extra },
    }),
  };
}

test('the shared handoff round-trips through a widget snapshot', () => {
  const handoff = buildSharedHandoff(onboarded());
  assert.ok(handoff);
  const read = readSharedHandoff(JSON.stringify({ version: 3, days: [], handoff }));
  assert.deepEqual(read, handoff);
  assert.deepEqual(handoffPlaces(read!), ['Oslo', 'Al-Noor']);
});

test('the shared handoff needs settings', () => {
  assert.equal(buildSharedHandoff({ 'bonnetid-tasbih': JSON.stringify(tasbih) }), null);
});

test('an oversized shared handoff drops tasbih first, then the prayer log', () => {
  const bigTasbih = JSON.stringify({ state: { note: 'x'.repeat(MAX_SHARED_HANDOFF_LENGTH) }, version: 2 });
  const withoutTasbih = buildSharedHandoff({ ...onboarded(), 'bonnetid-tasbih': bigTasbih });
  assert.deepEqual(Object.keys(withoutTasbih!), ['bonnetid-settings', 'bonnetid-prayer-log']);

  const bigLog = Object.fromEntries(
    Array.from({ length: 2000 }, (_, day) => [`2026-01-01|p${day}`, { status: 'prayed', at: day }]),
  );
  const onlySettings = buildSharedHandoff({
    ...onboarded(),
    'bonnetid-tasbih': bigTasbih,
    'bonnetid-prayer-log': JSON.stringify({ state: { log: bigLog }, version: 1 }),
  });
  assert.deepEqual(Object.keys(onlySettings!), ['bonnetid-settings']);

  assert.equal(buildSharedHandoff(onboarded({ note: 'x'.repeat(MAX_SHARED_HANDOFF_LENGTH) })), null);
});

test('a snapshot without a finished setup is not imported', () => {
  assert.equal(readSharedHandoff(null), null);
  assert.equal(readSharedHandoff('not json'), null);
  assert.equal(readSharedHandoff(JSON.stringify({ version: 3, days: [] })), null);
  const unfinished = buildSharedHandoff(stored());
  assert.equal(readSharedHandoff(JSON.stringify({ handoff: unfinished })), null);
});

test('the farewell waits until the new app is in the store', () => {
  assert.equal(newAppIsLive({ resultCount: 1, results: [{ version: '1.8.3' }] }), false);
  assert.equal(newAppIsLive({ resultCount: 1, results: [{ version: '2.0.0' }] }), true);
  assert.equal(newAppIsLive({ resultCount: 0, results: [] }), false);
  assert.equal(newAppIsLive(null), false);
});
