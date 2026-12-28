export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const system = code[0];
  const body = code.slice(1, 7);
  const check = code[7];
  const last = body[5];
  if (last === '0' || last === '1' || last === '2') {
    return `${system}${body.slice(0, 2)}${last}0000${body.slice(2, 5)}${check}`;
  }
  if (last === '3') return `${system}${body.slice(0, 3)}00000${body.slice(3, 5)}${check}`;
  if (last === '4') return `${system}${body.slice(0, 4)}00000${body[4]}${check}`;
  return `${system}${body.slice(0, 5)}0000${last}${check}`;
}

export function normalizeScannedBarcode(data: string, type: string): string {
  const code = data.trim();
  if (!/upc[-_]?e/i.test(type)) return code;
  const expanded = expandUpcE(code);
  return expanded ? `0${expanded}` : code;
}
