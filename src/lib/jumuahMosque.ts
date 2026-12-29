type SavedMosque = { orgNr: string; name: string };

export function separateJumuahMosque<T extends SavedMosque>(
  daily: T | null | undefined,
  jumuah: T | null | undefined,
): T | null {
  if (!daily || !jumuah || jumuah.orgNr === daily.orgNr) return null;
  return jumuah;
}
