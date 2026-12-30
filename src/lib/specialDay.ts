const DATE_PREFIX = /^(\d+)\.?\s+.+?\s+[\u2013\u2014-]\s+(.+)$/;

export function specialDayTitle(name: string, hijriDate: string): string {
  const day = Number(hijriDate.split('-')[2]);
  const match = name.match(DATE_PREFIX);
  return match && Number(match[1]) === day ? match[2] : name;
}
