export type PlistValue = string | number | boolean | null;

const readUInt = (bytes: Uint8Array, offset: number, size: number) => {
  let value = 0;
  for (let index = 0; index < size; index += 1) value = value * 256 + bytes[offset + index];
  return value;
};

export function parseFlatBinaryPlist(bytes: Uint8Array): Record<string, PlistValue> | null {
  if (bytes.length < 40 || String.fromCharCode(...bytes.subarray(0, 6)) !== 'bplist') return null;
  const trailer = bytes.length - 32;
  const offsetSize = bytes[trailer + 6];
  const refSize = bytes[trailer + 7];
  const objectCount = readUInt(bytes, trailer + 8, 8);
  const top = readUInt(bytes, trailer + 16, 8);
  const tableOffset = readUInt(bytes, trailer + 24, 8);
  const offsetOf = (ref: number) =>
    ref < objectCount ? readUInt(bytes, tableOffset + ref * offsetSize, offsetSize) : -1;

  const sized = (offset: number): [count: number, start: number] => {
    const low = bytes[offset] & 0x0f;
    if (low !== 0x0f) return [low, offset + 1];
    const size = 1 << (bytes[offset + 1] & 0x0f);
    return [readUInt(bytes, offset + 2, size), offset + 2 + size];
  };

  const scalar = (ref: number): PlistValue => {
    const offset = offsetOf(ref);
    if (offset < 0) return null;
    const marker = bytes[offset];
    if (marker === 0x08) return false;
    if (marker === 0x09) return true;
    const type = marker >> 4;
    if (type === 0x1) return readUInt(bytes, offset + 1, 1 << (marker & 0x0f));
    if (type !== 0x5 && type !== 0x6) return null;
    const [count, start] = sized(offset);
    let text = '';
    for (let index = 0; index < count; index += 1) {
      text += String.fromCharCode(
        type === 0x5 ? bytes[start + index] : readUInt(bytes, start + index * 2, 2),
      );
    }
    return text;
  };

  const root = offsetOf(top);
  if (root < 0 || bytes[root] >> 4 !== 0xd) return null;
  const [count, start] = sized(root);
  const result: Record<string, PlistValue> = {};
  for (let index = 0; index < count; index += 1) {
    const key = scalar(readUInt(bytes, start + index * refSize, refSize));
    if (typeof key !== 'string') continue;
    result[key] = scalar(readUInt(bytes, start + (count + index) * refSize, refSize));
  }
  return result;
}

export function bytesFromBase64(text: string): Uint8Array {
  const binary = atob(text);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
