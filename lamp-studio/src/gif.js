/**
 * Zero-dependency animated GIF (GIF87a / GIF89a) decoder + built-in lamp animation presets.
 * Runs cleanly in browsers and Node.js without external libraries.
 */

/**
 * Decode an animated GIF Uint8Array/ArrayBuffer into RGBA frames.
 * Handles global & local color tables, LZW variable-width codes, clear/EOI codes,
 * transparency, interlacing, and disposal methods 0/1/2/3.
 *
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {{ width: number, height: number, frames: Array<{ width: number, height: number, delayMs: number, data: Uint8ClampedArray }> }}
 */
export function decodeGif(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let pos = 0;

  const readByte = () => {
    if (pos >= bytes.length) throw new Error('Unexpected end of GIF data');
    return bytes[pos++];
  };
  const readU16 = () => {
    const lo = readByte();
    const hi = readByte();
    return lo | (hi << 8);
  };
  const readSubBlocks = () => {
    const chunks = [];
    let total = 0;
    while (pos < bytes.length) {
      const len = readByte();
      if (len === 0) break;
      if (pos + len > bytes.length) throw new Error('Truncated GIF sub-block');
      chunks.push(bytes.subarray(pos, pos + len));
      pos += len;
      total += len;
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  };

  if (bytes.length < 13) throw new Error('Not a valid GIF file');
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  if (header !== 'GIF87a' && header !== 'GIF89a') {
    throw new Error(`Unsupported GIF header: ${header}`);
  }
  pos = 6;

  const width = readU16();
  const height = readU16();
  const packed = readByte();
  const bgIndex = readByte();
  readByte(); // pixel aspect ratio

  const hasGct = (packed & 0x80) !== 0;
  const gctSize = 1 << ((packed & 0x07) + 1);
  let gct = null;
  if (hasGct) {
    gct = bytes.subarray(pos, pos + gctSize * 3);
    pos += gctSize * 3;
  }

  const canvas = new Uint8ClampedArray(width * height * 4);
  const frames = [];

  let disposal = 0;
  let transparentIndex = -1;
  let delayMs = 100;

  while (pos < bytes.length) {
    const sentinel = readByte();
    if (sentinel === 0x3b) break; // Trailer

    if (sentinel === 0x21) {
      const label = readByte();
      if (label === 0xf9) {
        // Graphic Control Extension
        const blockSize = readByte();
        if (blockSize >= 4) {
          const gcePacked = readByte();
          disposal = (gcePacked >> 2) & 0x07;
          const hasTrans = (gcePacked & 0x01) !== 0;
          const delayCs = readU16();
          const tIdx = readByte();
          delayMs = delayCs > 0 ? delayCs * 10 : 100;
          transparentIndex = hasTrans ? tIdx : -1;
          for (let i = 4; i < blockSize; i++) readByte();
        } else {
          pos += blockSize;
        }
        if (readByte() !== 0) {
          // Consume unexpected remainder until 0
          while (pos < bytes.length && readByte() !== 0) { /* skip */ }
        }
      } else {
        readSubBlocks();
      }
      continue;
    }

    if (sentinel === 0x2c) {
      const left = readU16();
      const top = readU16();
      const fw = readU16();
      const fh = readU16();
      const imgPacked = readByte();

      const hasLct = (imgPacked & 0x80) !== 0;
      const interlaced = (imgPacked & 0x40) !== 0;
      const lctSize = 1 << ((imgPacked & 0x07) + 1);
      let palette = gct;
      if (hasLct) {
        palette = bytes.subarray(pos, pos + lctSize * 3);
        pos += lctSize * 3;
      }

      const minCodeSize = readByte();
      const lzwData = readSubBlocks();
      const indices = lzwDecode(minCodeSize, lzwData, fw * fh);

      let prevCanvas = null;
      if (disposal === 3) {
        prevCanvas = new Uint8ClampedArray(canvas);
      }

      // Composite frame onto full canvas
      if (palette) {
        const writeRow = (srcRow, dstRow) => {
          const cy = top + dstRow;
          if (cy < 0 || cy >= height) return;
          const srcBase = srcRow * fw;
          const dstBase = cy * width;
          for (let x = 0; x < fw; x++) {
            const cx = left + x;
            if (cx < 0 || cx >= width) continue;
            const idx = indices[srcBase + x];
            if (idx === transparentIndex) continue;
            const pOff = idx * 3;
            const cOff = (dstBase + cx) * 4;
            canvas[cOff] = palette[pOff] ?? 0;
            canvas[cOff + 1] = palette[pOff + 1] ?? 0;
            canvas[cOff + 2] = palette[pOff + 2] ?? 0;
            canvas[cOff + 3] = 255;
          }
        };

        if (!interlaced) {
          for (let y = 0; y < fh; y++) writeRow(y, y);
        } else {
          const passes = [
            [0, 8],
            [4, 8],
            [2, 4],
            [1, 2],
          ];
          let srcRow = 0;
          for (const [start, step] of passes) {
            for (let y = start; y < fh; y += step) {
              writeRow(srcRow++, y);
            }
          }
        }
      }

      frames.push({
        width,
        height,
        delayMs,
        data: new Uint8ClampedArray(canvas),
      });

      // Apply disposal for next frame
      if (disposal === 2) {
        const bgR = hasGct && bgIndex !== transparentIndex ? gct[bgIndex * 3] : 0;
        const bgG = hasGct && bgIndex !== transparentIndex ? gct[bgIndex * 3 + 1] : 0;
        const bgB = hasGct && bgIndex !== transparentIndex ? gct[bgIndex * 3 + 2] : 0;
        const bgA = transparentIndex === bgIndex ? 0 : (hasGct ? 255 : 0);
        for (let y = 0; y < fh; y++) {
          const cy = top + y;
          if (cy < 0 || cy >= height) continue;
          for (let x = 0; x < fw; x++) {
            const cx = left + x;
            if (cx < 0 || cx >= width) continue;
            const cOff = (cy * width + cx) * 4;
            canvas[cOff] = bgR;
            canvas[cOff + 1] = bgG;
            canvas[cOff + 2] = bgB;
            canvas[cOff + 3] = bgA;
          }
        }
      } else if (disposal === 3 && prevCanvas) {
        canvas.set(prevCanvas);
      }

      // Reset GCE defaults for next frame
      disposal = 0;
      transparentIndex = -1;
      delayMs = 100;
      continue;
    }

    // Unknown byte — stop cleanly if we already decoded frames
    break;
  }

  if (frames.length === 0) {
    throw new Error('No image frames found in GIF');
  }
  return { width, height, frames };
}

function lzwDecode(minCodeSize, data, pixelCount) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  const prefix = new Int32Array(4096);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4096);
  const out = new Uint8Array(pixelCount);

  let codeSize = minCodeSize + 1;
  let codeMask = (1 << codeSize) - 1;
  let nextCode = eoiCode + 1;
  let bitBuf = 0;
  let bitCount = 0;
  let bytePos = 0;
  let outPos = 0;
  let oldCode = -1;
  let firstChar = 0;

  const resetDict = () => {
    codeSize = minCodeSize + 1;
    codeMask = (1 << codeSize) - 1;
    nextCode = eoiCode + 1;
    oldCode = -1;
  };

  const readCode = () => {
    while (bitCount < codeSize) {
      if (bytePos >= data.length) return -1;
      bitBuf |= data[bytePos++] << bitCount;
      bitCount += 8;
    }
    const code = bitBuf & codeMask;
    bitBuf >>= codeSize;
    bitCount -= codeSize;
    return code;
  };

  for (let i = 0; i < clearCode; i++) {
    suffix[i] = i;
  }

  while (outPos < pixelCount) {
    const code = readCode();
    if (code === -1 || code === eoiCode) break;

    if (code === clearCode) {
      resetDict();
      continue;
    }

    if (oldCode === -1) {
      if (code < clearCode) {
        out[outPos++] = suffix[code];
        oldCode = code;
        firstChar = code;
      }
      continue;
    }

    let inCode = code;
    let stackPos = 0;

    if (code >= nextCode) {
      stack[stackPos++] = firstChar;
      inCode = oldCode;
    }

    while (inCode >= clearCode) {
      stack[stackPos++] = suffix[inCode];
      inCode = prefix[inCode];
      if (stackPos >= 4096) break;
    }

    firstChar = suffix[inCode];
    stack[stackPos++] = firstChar;

    while (stackPos > 0 && outPos < pixelCount) {
      out[outPos++] = stack[--stackPos];
    }

    if (nextCode < 4096) {
      prefix[nextCode] = oldCode;
      suffix[nextCode] = firstChar;
      nextCode++;
      if (nextCode > codeMask && codeSize < 12) {
        codeSize++;
        codeMask = (1 << codeSize) - 1;
      }
    }

    oldCode = code;
  }

  return out;
}

/**
 * Sample N evenly spaced frames from a decoded source sequence (clamped to 2..10).
 */
export function sampleFrames(sourceFrames, targetCount) {
  const n = Math.max(2, Math.min(10, Math.round(targetCount)));
  if (!sourceFrames || sourceFrames.length === 0) return [];
  if (sourceFrames.length === 1) {
    return Array.from({ length: n }, () => sourceFrames[0]);
  }
  if (sourceFrames.length === n) return sourceFrames.slice();
  const out = [];
  for (let i = 0; i < n; i++) {
    const idx = Math.min(
      sourceFrames.length - 1,
      Math.floor((i * sourceFrames.length) / n)
    );
    out.push(sourceFrames[idx]);
  }
  return out;
}

/* ── Built-in animated pixel-art presets (instant try-out without needing a GIF) ── */

export const PRESETS = [
  {
    id: 'heartbeat',
    name: 'Pulsing Heart',
    width: 16,
    height: 16,
    frameCount: 6,
    ticksPerFrame: 6,
    build() {
      const w = 16, h = 16;
      const scales = [0.76, 0.92, 1.02, 0.86, 0.96, 0.78];
      return scales.map((s) => {
        const frame = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const nx = ((x + 0.5) / w - 0.5) * 2.5 / s;
            const ny = (0.48 - (y + 0.5) / h) * 2.6 / s;
            const eq = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny;
            frame[y * w + x] = eq <= 0 ? 1 : 0;
          }
        }
        return frame;
      });
    },
  },
  {
    id: 'campfire',
    name: 'Campfire Flame',
    width: 16,
    height: 16,
    frameCount: 8,
    ticksPerFrame: 5,
    build() {
      const w = 16, h = 16, n = 8;
      return Array.from({ length: n }, (_, f) => {
        const frame = new Uint8Array(w * h);
        const phase = (f / n) * Math.PI * 2;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const ny = (h - 1 - y) / (h - 1); // 0 at bottom, 1 at top
            const sway = Math.sin(phase + ny * 4.2) * 1.45 * ny;
            const dx = Math.abs((x + 0.5) - (w / 2 + sway));
            const halfW = (1 - Math.pow(ny, 0.85)) * 5.6 + Math.sin(phase * 2 + ny * 3) * 0.55;
            // Hollow inner ember flicker
            const coreDist = Math.hypot((x + 0.5) - (w / 2 + sway * 0.4), (y - 11.5) * 1.2);
            const inFlame = y >= 1 && y <= 14 && dx <= halfW;
            const emberCutout = coreDist < 1.55 + Math.sin(phase + x) * 0.35;
            // Logs at very bottom row
            const logs = y === 15 && x >= 3 && x <= 12;
            frame[y * w + x] = (inFlame && !emberCutout) || logs ? 1 : 0;
          }
        }
        return frame;
      });
    },
  },
  {
    id: 'radar',
    name: 'Radar Sweep',
    width: 16,
    height: 16,
    frameCount: 8,
    ticksPerFrame: 4,
    build() {
      const w = 16, h = 16, n = 8;
      return Array.from({ length: n }, (_, f) => {
        const frame = new Uint8Array(w * h);
        const sweep = (f / n) * Math.PI * 2;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const dx = x - 7.5;
            const dy = y - 7.5;
            const r = Math.hypot(dx, dy);
            const ring = Math.abs(r - 7.0) < 0.65;
            const center = r < 1.1;
            let ang = Math.atan2(dy, dx);
            if (ang < 0) ang += Math.PI * 2;
            let diff = sweep - ang;
            while (diff < 0) diff += Math.PI * 2;
            while (diff >= Math.PI * 2) diff -= Math.PI * 2;
            const inBeam = r < 6.7 && diff < 0.78;
            // Blip appears when beam passes
            const blip = x === 11 && y === 4 && (f === 6 || f === 7 || f === 0);
            frame[y * w + x] = ring || center || inBeam || blip ? 1 : 0;
          }
        }
        return frame;
      });
    },
  },
  {
    id: 'equalizer',
    name: 'Audio Bars',
    width: 16,
    height: 12,
    frameCount: 8,
    ticksPerFrame: 5,
    build() {
      const w = 16, h = 12, n = 8;
      const barPhases = [0, 1.1, 2.3, 0.6, 3.1, 1.8, 4.0, 2.7];
      return Array.from({ length: n }, (_, f) => {
        const frame = new Uint8Array(w * h);
        const t = (f / n) * Math.PI * 2;
        for (let bar = 0; bar < 8; bar++) {
          const level = Math.round(2 + (Math.sin(t + barPhases[bar]) * 0.5 + 0.5) * (h - 3));
          const bx = bar * 2;
          for (let y = h - level; y < h; y++) {
            frame[y * w + bx] = 1;
            if (bx + 1 < w && bar < 8) {
              // 1-wide bar with 1-px gap looks crisp on lamps
            }
          }
        }
        // Make each bar 1 lamp wide with baseline lit
        for (let x = 0; x < w; x++) frame[(h - 1) * w + x] = 1;
        return frame;
      });
    },
  },
  {
    id: 'eyes',
    name: 'Blinking Face',
    width: 16,
    height: 12,
    frameCount: 6,
    ticksPerFrame: 8,
    build() {
      const w = 16, h = 12;
      // 0-3 open, 4 half blink, 5 closed
      const states = ['open', 'open', 'look', 'open', 'half', 'closed'];
      return states.map((st) => {
        const frame = new Uint8Array(w * h);
        const set = (x, y) => { if (x >= 0 && x < w && y >= 0 && y < h) frame[y * w + x] = 1; };
        // Border frame
        for (let x = 1; x < w - 1; x++) { set(x, 0); set(x, h - 1); }
        for (let y = 1; y < h - 1; y++) { set(0, y); set(w - 1, y); }
        // Eyes
        const drawEye = (cx) => {
          if (st === 'closed') {
            for (let dx = -1; dx <= 1; dx++) set(cx + dx, 4);
          } else if (st === 'half') {
            for (let dx = -1; dx <= 1; dx++) { set(cx + dx, 4); set(cx + dx, 5); }
          } else {
            for (let dy = 3; dy <= 5; dy++) {
              for (let dx = -1; dx <= 1; dx++) set(cx + dx, dy);
            }
            // Dark pupil shift
            const px = st === 'look' ? cx + 1 : cx;
            frame[4 * w + px] = 0;
          }
        };
        drawEye(4);
        drawEye(11);
        // Smile
        for (let x = 5; x <= 10; x++) set(x, 9);
        set(4, 8);
        set(11, 8);
        return frame;
      });
    },
  },
];
