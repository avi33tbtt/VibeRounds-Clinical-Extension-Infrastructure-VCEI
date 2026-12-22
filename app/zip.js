// A minimal ZIP writer (files stored, not compressed), enough for a package of small text files.
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = bytes => (bytes.reduce((c, b) => TABLE[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
const le = (size, ...values) => { const out = new Uint8Array(values.length * size), view = new DataView(out.buffer); values.forEach((v, i) => size === 2 ? view.setUint16(i * 2, v, true) : view.setUint32(i * 4, v, true)); return out; };

export function zip(files) {
  const local = [], central = [];
  let offset = 0;
  for (const [path, text] of files) {
    const name = new TextEncoder().encode(path), data = new TextEncoder().encode(text);
    // version, flags (UTF-8 names), method, time, date (1980-01-01), then CRC and sizes
    const common = [le(2, 20, 0x800, 0, 0, 33), le(4, crc(data), data.length, data.length), le(2, name.length, 0)];
    const head = [le(4, 0x04034b50), ...common, name, data];
    central.push(le(4, 0x02014b50), le(2, 20), ...common, le(2, 0, 0, 0), le(4, 0, offset), name);
    local.push(...head);
    offset += head.reduce((t, p) => t + p.length, 0);
  }
  const size = central.reduce((t, p) => t + p.length, 0);
  const parts = [...local, ...central, le(4, 0x06054b50), le(2, 0, 0, files.length, files.length), le(4, size, offset), le(2, 0)];
  const out = new Uint8Array(parts.reduce((t, p) => t + p.length, 0));
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
  return out;
}
