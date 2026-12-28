import { parsePrayerLog } from './prayerLog.ts';

export const HANDOFF_KEYS = ['bonnetid-settings', 'bonnetid-prayer-log', 'bonnetid-tasbih'] as const;

export type HandoffKey = (typeof HANDOFF_KEYS)[number];
export type HandoffPayload = Partial<Record<HandoffKey, string>>;

export const MAX_HANDOFF_LENGTH = 512 * 1024;
export const MAX_SHARED_HANDOFF_LENGTH = 48 * 1024;
export const MOVED_LOG_KEY = '2099-01-01|moved';

const PRIVATE_SETTINGS = ['supportTicketId', 'supportSessionId', 'handoffSent'];
const PLACE_FIELDS: Record<string, string[]> = {
  location: ['iso', 'name'],
  homeLocation: ['iso', 'name'],
  mosque: ['orgNr', 'name'],
  jumuahMosque: ['orgNr', 'name'],
};

type Persisted = { state: Record<string, unknown>; version: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function parsePersisted(raw: unknown): Persisted | null {
  if (typeof raw !== 'string') return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || !isRecord(value.state) || typeof value.version !== 'number') return null;
  return { state: value.state, version: value.version };
}

function validPlace(value: unknown, fields: string[]): boolean {
  return value === null || (isRecord(value) && fields.every((field) => typeof value[field] === 'string'));
}

function cleanSettings(state: Record<string, unknown>): Record<string, unknown> {
  const clean = { ...state };
  for (const field of PRIVATE_SETTINGS) delete clean[field];
  for (const [field, required] of Object.entries(PLACE_FIELDS)) {
    if (field in clean && !validPlace(clean[field], required)) delete clean[field];
  }
  return clean;
}

function clean(key: HandoffKey, persisted: Persisted): Persisted {
  if (key === 'bonnetid-settings') return { ...persisted, state: cleanSettings(persisted.state) };
  if (key === 'bonnetid-prayer-log') {
    return { ...persisted, state: { log: parsePrayerLog(JSON.stringify(persisted.state.log ?? {})) } };
  }
  return persisted;
}

export function buildHandoffPayload(stored: Record<string, unknown>): HandoffPayload {
  const payload: HandoffPayload = {};
  for (const key of HANDOFF_KEYS) {
    const persisted = parsePersisted(stored[key]);
    if (persisted) payload[key] = JSON.stringify(clean(key, persisted));
  }
  return payload;
}

export function readHandoffPayload(data: string): HandoffPayload | null {
  if (data.length > MAX_HANDOFF_LENGTH) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    return null;
  }
  if (!isRecord(raw)) return null;
  const payload = buildHandoffPayload(raw);
  return payload['bonnetid-settings'] ? payload : null;
}

export function buildSharedHandoff(stored: Record<string, unknown>): HandoffPayload | null {
  const payload = buildHandoffPayload(stored);
  if (!payload['bonnetid-settings']) return null;
  for (const optional of ['bonnetid-tasbih', 'bonnetid-prayer-log'] as const) {
    if (JSON.stringify(payload).length <= MAX_SHARED_HANDOFF_LENGTH) return payload;
    delete payload[optional];
  }
  return JSON.stringify(payload).length <= MAX_SHARED_HANDOFF_LENGTH ? payload : null;
}

export function readSharedHandoff(snapshotJson: string | null): HandoffPayload | null {
  if (!snapshotJson) return null;
  let snapshot: unknown;
  try {
    snapshot = JSON.parse(snapshotJson);
  } catch {
    return null;
  }
  if (!isRecord(snapshot) || !isRecord(snapshot.handoff)) return null;
  const payload = readHandoffPayload(JSON.stringify(snapshot.handoff));
  const settings = parsePersisted(payload?.['bonnetid-settings'])?.state;
  return payload && settings?.onboardingDone === true ? payload : null;
}

export function handoffPlaces(payload: HandoffPayload): string[] {
  const state = parsePersisted(payload['bonnetid-settings'])?.state;
  if (!state) return [];
  return [state.location, state.mosque]
    .map((place) => (isRecord(place) && typeof place.name === 'string' ? place.name : null))
    .filter((name): name is string => name != null && name.length > 0);
}

export function newAppIsLive(lookup: unknown): boolean {
  if (!isRecord(lookup) || !Array.isArray(lookup.results)) return false;
  const listing: unknown = lookup.results[0];
  if (!isRecord(listing) || typeof listing.version !== 'string') return false;
  return Number.parseInt(listing.version, 10) >= 2;
}

export type HandoffStage = 'nudge' | 'lock';

export function handoffStage(
  flag: { enabled: boolean; variant?: string } | undefined,
): HandoffStage | null {
  if (flag?.enabled !== true) return null;
  return flag.variant === 'lock' ? 'lock' : 'nudge';
}
