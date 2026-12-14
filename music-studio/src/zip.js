/**
 * Zero-dependency ZIP archive writer (STORE method, UTF-8 filenames, CRC-32).
 */

const textEncoder = new TextEncoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZip(entries) {
  const prepared = entries.map((e) => {
    const nameBytes = textEncoder.encode(e.name);
    const dataBytes = typeof e.content === 'string'
      ? textEncoder.encode(e.content)
      : (e.content instanceof Uint8Array ? e.content : new Uint8Array(e.content));
    return { nameBytes, dataBytes, crc: crc32(dataBytes), offset: 0 };
  });

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  let totalSize = 0;
  for (const item of prepared) {
    item.offset = totalSize;
    totalSize += 30 + item.nameBytes.length + item.dataBytes.length;
  }
  const centralDirOffset = totalSize;
  for (const item of prepared) {
    totalSize += 46 + item.nameBytes.length;
  }
  const centralDirSize = totalSize - centralDirOffset;
  totalSize += 22;

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  let pos = 0;

  for (const item of prepared) {
    view.setUint32(pos, 0x04034b50, true); pos += 4;
    view.setUint16(pos, 20, true); pos += 2;
    view.setUint16(pos, 0x0800, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, dosTime, true); pos += 2;
    view.setUint16(pos, dosDate, true); pos += 2;
    view.setUint32(pos, item.crc, true); pos += 4;
    view.setUint32(pos, item.dataBytes.length, true); pos += 4;
    view.setUint32(pos, item.dataBytes.length, true); pos += 4;
    view.setUint16(pos, item.nameBytes.length, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    out.set(item.nameBytes, pos); pos += item.nameBytes.length;
    out.set(item.dataBytes, pos); pos += item.dataBytes.length;
  }

  for (const item of prepared) {
    view.setUint32(pos, 0x02014b50, true); pos += 4;
    view.setUint16(pos, 20, true); pos += 2;
    view.setUint16(pos, 20, true); pos += 2;
    view.setUint16(pos, 0x0800, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, dosTime, true); pos += 2;
    view.setUint16(pos, dosDate, true); pos += 2;
    view.setUint32(pos, item.crc, true); pos += 4;
    view.setUint32(pos, item.dataBytes.length, true); pos += 4;
    view.setUint32(pos, item.dataBytes.length, true); pos += 4;
    view.setUint16(pos, item.nameBytes.length, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint32(pos, 0, true); pos += 4;
    view.setUint32(pos, item.offset, true); pos += 4;
    out.set(item.nameBytes, pos); pos += item.nameBytes.length;
  }

  view.setUint32(pos, 0x06054b50, true); pos += 4;
  view.setUint16(pos, 0, true); pos += 2;
  view.setUint16(pos, 0, true); pos += 2;
  view.setUint16(pos, prepared.length, true); pos += 2;
  view.setUint16(pos, prepared.length, true); pos += 2;
  view.setUint32(pos, centralDirSize, true); pos += 4;
  view.setUint32(pos, centralDirOffset, true); pos += 4;
  view.setUint16(pos, 0, true); pos += 2;

  return out;
}
