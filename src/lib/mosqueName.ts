import type { Mosque } from '../api/types.ts';
import type { SavedMosque } from '../store/settings.ts';

const PLACEHOLDER_NAME = 'string';

function realName(value: string | null | undefined): string {
  const name = value?.trim() ?? '';
  return name.toLowerCase() === PLACEHOLDER_NAME ? '' : name;
}

export function mosqueDisplayName(
  orgName: string | null | undefined,
  registeredName: string | null | undefined,
  orgNr: string,
): string {
  return realName(orgName) || realName(registeredName) || orgNr;
}

export function savedMosqueWithFreshName(
  saved: SavedMosque | null,
  fetched: Pick<Mosque, 'org_nr' | 'name'> | undefined,
): SavedMosque | null {
  if (!saved || !fetched || fetched.org_nr !== saved.orgNr) return null;
  if (!fetched.name || fetched.name === saved.name) return null;
  return { ...saved, name: fetched.name };
}
