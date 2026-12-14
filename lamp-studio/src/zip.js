/**
 * Zero-dependency ZIP archive writer (STORE method, UTF-8 filenames, CRC-32).
 * Produces standard .zip files compatible with Windows, macOS, and Linux.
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

/**
 * Create a ZIP archive from an array of { name: string, content: string | Uint8Array }.
 * @param {Array<{ name: string, content: string | Uint8Array }>} entries
 * @returns {Uint8Array}
 */
export function buildZip(entries) {
  const prepared = entries.map((e) => {
    const nameBytes = textEncoder.encode(e.name);
    const dataBytes = typeof e.content === 'string'
      ? textEncoder.encode(e.content)
      : (e.content instanceof Uint8Array ? e.content : new Uint8Array(e.content));
    return {
      nameBytes,
      dataBytes,
      crc: crc32(dataBytes),
      offset: 0,
    };
  });

  // DOS timestamp (fixed deterministic date or current)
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
  totalSize += 22; // End of Central Directory

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  let pos = 0;

  // Local file headers + data
  for (const item of prepared) {
    view.setUint32(pos, 0x04034b50, true); pos += 4; // Local file header signature
    view.setUint16(pos, 20, true); pos += 2;         // Version needed (2.0)
    view.setUint16(pos, 0x0800, true); pos += 2;     // General purpose bit flag (UTF-8)
    view.setUint16(pos, 0, true); pos += 2;          // Compression method (0 = STORE)
    view.setUint16(pos, dosTime, true); pos += 2;
    view.setUint16(pos, dosDate, true); pos += 2;
    view.setUint32(pos, item.crc, true); pos += 4;
    view.setUint32(pos, item.dataBytes.length, true); pos += 4;
    view.setUint32(pos, item.dataBytes.length, true); pos += 4;
    view.setUint16(pos, item.nameBytes.length, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;          // Extra field length
    out.set(item.nameBytes, pos); pos += item.nameBytes.length;
    out.set(item.dataBytes, pos); pos += item.dataBytes.length;
  }

  // Central directory headers
  for (const item of prepared) {
    view.setUint32(pos, 0x02014b50, true); pos += 4; // Central directory signature
    view.setUint16(pos, 20, true); pos += 2;         // Version made by
    view.setUint16(pos, 20, true); pos += 2;         // Version needed
    view.setUint16(pos, 0x0800, true); pos += 2;     // UTF-8 flag
    view.setUint16(pos, 0, true); pos += 2;          // STORE
    view.setUint16(pos, dosTime, true); pos += 2;
    view.setUint16(pos, dosDate, true); pos += 2;
    view.setUint32(pos, item.crc, true); pos += 4;
    view.setUint32(pos, item.dataBytes.length, true); pos += 4;
    view.setUint32(pos, item.dataBytes.length, true); pos += 4;
    view.setUint16(pos, item.nameBytes.length, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;          // Extra length
    view.setUint16(pos, 0, true); pos += 2;          // Comment length
    view.setUint16(pos, 0, true); pos += 2;          // Disk number
    view.setUint16(pos, 0, true); pos += 2;          // Internal attrs
    view.setUint32(pos, 0, true); pos += 4;          // External attrs
    view.setUint32(pos, item.offset, true); pos += 4;
    out.set(item.nameBytes, pos); pos += item.nameBytes.length;
  }

  // End of Central Directory record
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
