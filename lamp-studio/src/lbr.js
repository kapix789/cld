/**
 * Little Big Redstone (26.1.2 / ATM11) Redstone Lamp Animator Compiler & Exporters.
 *
 * Generates:
 *  - Deduplicated Floppy Disk circuits (.snbt files for <minecraft>/little_big_redstone/microchips/)
 *  - Clock Microchip (.snbt: Battery -> Sequencer -> Selector[Counter] -> wireless Tags)
 *  - Building Gadgets 2 Template Manager JSON (ATM11 26.1.2 verified format, <= 50k cells)
 *  - Exact survival material list (physical blocks + Logic Array items + Redstone Bits)
 */

export const BOARD_WIDTH = 480;   // MicrochipBlockEntity.CIRCUIT_BOUNDS (240 / 0.5)
export const BOARD_HEIGHT = 256;  // MicrochipBlockEntity.CIRCUIT_BOUNDS (128 / 0.5)
export const MIN_FRAMES = 2;
export const MAX_FRAMES = 10;     // Single LogicSelector supports 2..10 outputs cleanly
export const BG2_MAX_VOLUME = 50000;

/**
 * 16 Little Big Redstone dyed Microchip colors in high-contrast visual order.
 */
export const DYE_COLORS = [
  { id: 'red',        label: 'Red',        hex: '#d93829', text: '#ffffff' },
  { id: 'blue',       label: 'Blue',       hex: '#3b6fe0', text: '#ffffff' },
  { id: 'lime',       label: 'Lime',       hex: '#6ec92a', text: '#0f1708' },
  { id: 'yellow',     label: 'Yellow',     hex: '#f2c938', text: '#1d1806' },
  { id: 'orange',     label: 'Orange',     hex: '#eb7d24', text: '#1b0e04' },
  { id: 'cyan',       label: 'Cyan',       hex: '#1ba8b8', text: '#06191c' },
  { id: 'magenta',    label: 'Magenta',    hex: '#c949b0', text: '#ffffff' },
  { id: 'white',      label: 'White',      hex: '#e8e6df', text: '#141413' },
  { id: 'light_blue', label: 'Light Blue', hex: '#63b4eb', text: '#091924' },
  { id: 'pink',       label: 'Pink',       hex: '#f08bb5', text: '#240b15' },
  { id: 'green',      label: 'Green',      hex: '#467a29', text: '#ffffff' },
  { id: 'purple',     label: 'Purple',     hex: '#7e3db8', text: '#ffffff' },
  { id: 'brown',      label: 'Brown',      hex: '#82522d', text: '#ffffff' },
  { id: 'light_gray', label: 'Light Gray', hex: '#a3a5a0', text: '#141413' },
  { id: 'gray',       label: 'Gray',       hex: '#595d5c', text: '#ffffff' },
  { id: 'black',      label: 'Black',      hex: '#222426', text: '#f0efe9' },
];

export const WALL_FACINGS = {
  south: {
    id: 'south',
    label: 'South (+Z)',
    hint: 'Viewer stands South looking North. Left→Right is +X. Lamps on South face, Microchips 1 block North.',
    ioDirection: 'south',
  },
  north: {
    id: 'north',
    label: 'North (-Z)',
    hint: 'Viewer stands North looking South. Left→Right is -X. Lamps on North face, Microchips 1 block South.',
    ioDirection: 'north',
  },
  east: {
    id: 'east',
    label: 'East (+X)',
    hint: 'Viewer stands East looking West. Left→Right is -Z. Lamps on East face, Microchips 1 block West.',
    ioDirection: 'east',
  },
  west: {
    id: 'west',
    label: 'West (-X)',
    hint: 'Viewer stands West looking East. Left→Right is +Z. Lamps on West face, Microchips 1 block East.',
    ioDirection: 'west',
  },
  up: {
    id: 'up',
    label: 'Floor / Up (+Y)',
    hint: 'Horizontal floor screen viewed from above (North is top). Lamps on top, Microchips directly underneath.',
    ioDirection: 'up',
  },
};

/**
 * Sanitize a project prefix for both LBR FloppyDiskProgramName ([a-zA-Z0-9_], <= 32)
 * and LogicTagLabel ([a-zA-Z0-9_/], <= 24).
 */
export function sanitizePrefix(raw) {
  const cleaned = String(raw || 'lamp')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 16);
  return cleaned || 'lamp';
}

export function tagLabelForFrame(prefix, frameIndex) {
  // frameIndex is 0-based; display 1-based: e.g. "lamp/f1" .. "lamp/f10"
  return `${sanitizePrefix(prefix)}/f${frameIndex + 1}`;
}

export function programNameForClock(prefix) {
  return `${sanitizePrefix(prefix)}_clock`.slice(0, 32);
}

export function programNameForDisk(prefix, diskIndex) {
  return `${sanitizePrefix(prefix)}_d${diskIndex + 1}`.slice(0, 32);
}

/* ── Image-to-Lamp Quantization (Threshold / Bayer 4x4 / Floyd-Steinberg) ── */

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

/**
 * Resize and binarize an RGBA image frame into a W x H Uint8Array of 0/1 lamp states.
 * Pure JS (works identically in browser & Node tests).
 */
export function quantizeFrameRgba(src, dstW, dstH, opts = {}) {
  const {
    fit = 'cover',         // 'contain' | 'cover' | 'stretch'
    threshold = 128,       // 0..255
    contrast = 0,          // -100..100
    invert = false,
    dither = 'threshold',  // 'threshold' | 'bayer' | 'floyd'
  } = opts;

  const { width: srcW, height: srcH, data } = src;
  const lum = new Float32Array(dstW * dstH);

  // Compute source crop/letterbox mapping
  let drawX = 0, drawY = 0, drawW = dstW, drawH = dstH;
  let cropX = 0, cropY = 0, cropW = srcW, cropH = srcH;

  if (fit === 'contain') {
    const scale = Math.min(dstW / srcW, dstH / srcH);
    drawW = srcW * scale;
    drawH = srcH * scale;
    drawX = (dstW - drawW) / 2;
    drawY = (dstH - drawH) / 2;
  } else if (fit === 'cover') {
    const scale = Math.max(dstW / srcW, dstH / srcH);
    cropW = dstW / scale;
    cropH = dstH / scale;
    cropX = (srcW - cropW) / 2;
    cropY = (srcH - cropH) / 2;
  }

  const contrastFactor = contrast === 0
    ? 1
    : Math.pow((contrast + 100) / 100, 1.6);

  // Box-filter downsampling for crisp, anti-aliased lamp luminance
  for (let y = 0; y < dstH; y++) {
    for (let x = 0; x < dstW; x++) {
      let sx0, sy0, sx1, sy1;
      if (fit === 'contain') {
        if (x + 1 <= drawX || x >= drawX + drawW || y + 1 <= drawY || y >= drawY + drawH) {
          lum[y * dstW + x] = 0;
          continue;
        }
        sx0 = ((x - drawX) / drawW) * srcW;
        sy0 = ((y - drawY) / drawH) * srcH;
        sx1 = ((x + 1 - drawX) / drawW) * srcW;
        sy1 = ((y + 1 - drawY) / drawH) * srcH;
      } else {
        sx0 = cropX + (x / dstW) * cropW;
        sy0 = cropY + (y / dstH) * cropH;
        sx1 = cropX + ((x + 1) / dstW) * cropW;
        sy1 = cropY + ((y + 1) / dstH) * cropH;
      }

      const ix0 = Math.max(0, Math.floor(sx0));
      const iy0 = Math.max(0, Math.floor(sy0));
      const ix1 = Math.min(srcW, Math.max(ix0 + 1, Math.ceil(sx1)));
      const iy1 = Math.min(srcH, Math.max(iy0 + 1, Math.ceil(sy1)));

      let sum = 0;
      let cnt = 0;
      for (let sy = iy0; sy < iy1; sy++) {
        const rowOff = sy * srcW;
        for (let sx = ix0; sx < ix1; sx++) {
          const p = (rowOff + sx) * 4;
          const a = data[p + 3] / 255;
          const l = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) * a;
          sum += l;
          cnt++;
        }
      }
      let v = cnt > 0 ? sum / cnt : 0;
      if (contrastFactor !== 1) {
        v = (v - 128) * contrastFactor + 128;
      }
      if (invert) v = 255 - v;
      lum[y * dstW + x] = Math.max(0, Math.min(255, v));
    }
  }

  const out = new Uint8Array(dstW * dstH);

  if (dither === 'bayer') {
    for (let y = 0; y < dstH; y++) {
      for (let x = 0; x < dstW; x++) {
        const b = ((BAYER_4X4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * 96;
        out[y * dstW + x] = (lum[y * dstW + x] + b) >= threshold ? 1 : 0;
      }
    }
  } else if (dither === 'floyd') {
    const err = new Float32Array(lum);
    for (let y = 0; y < dstH; y++) {
      for (let x = 0; x < dstW; x++) {
        const i = y * dstW + x;
        const old = err[i];
        const val = old >= threshold ? 255 : 0;
        out[i] = val ? 1 : 0;
        const e = (old - val) * 0.85;
        if (x + 1 < dstW) err[i + 1] += e * (7 / 16);
        if (y + 1 < dstH) {
          if (x > 0) err[i + dstW - 1] += e * (3 / 16);
          err[i + dstW] += e * (5 / 16);
          if (x + 1 < dstW) err[i + dstW + 1] += e * (1 / 16);
        }
      }
    }
  } else {
    for (let i = 0; i < lum.length; i++) {
      out[i] = lum[i] >= threshold ? 1 : 0;
    }
  }

  return out;
}

/* ── Pattern Simplifier (optional Floppy Disk budget reduction) ── */

function popcount(n) {
  let c = 0;
  let v = n >>> 0;
  while (v) {
    v &= v - 1;
    c++;
  }
  return c;
}

/**
 * Optionally reduce total unique animated patterns to at most `maxDisks`
 * by remapping the rarest patterns to the closest kept pattern (or static 0/all-1)
 * by Hamming distance. Returns new frames array without mutating inputs.
 */
export function simplifyPatterns(frames, width, height, maxDisks) {
  const frameCount = frames.length;
  if (!maxDisks || maxDisks <= 0 || frameCount < 2) {
    return frames.map((f) => new Uint8Array(f));
  }
  const fullMask = (1 << frameCount) - 1;
  const count = width * height;
  const masks = new Uint16Array(count);
  const freq = new Map();

  for (let i = 0; i < count; i++) {
    let m = 0;
    for (let f = 0; f < frameCount; f++) {
      if (frames[f][i]) m |= (1 << f);
    }
    masks[i] = m;
    if (m !== 0 && m !== fullMask) {
      freq.set(m, (freq.get(m) || 0) + 1);
    }
  }

  if (freq.size <= maxDisks) {
    return frames.map((f) => new Uint8Array(f));
  }

  // Keep the `maxDisks` most frequent animated patterns + static 0 and fullMask
  const sorted = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
  const kept = [0, fullMask, ...sorted.slice(0, maxDisks).map(([m]) => m)];

  const remap = new Map();
  for (const [m] of sorted.slice(maxDisks)) {
    let best = kept[0];
    let bestDist = Infinity;
    for (const candidate of kept) {
      const d = popcount(m ^ candidate);
      if (d < bestDist) {
        bestDist = d;
        best = candidate;
      }
    }
    remap.set(m, best);
  }

  const nextFrames = Array.from({ length: frameCount }, () => new Uint8Array(count));
  for (let i = 0; i < count; i++) {
    const m = remap.has(masks[i]) ? remap.get(masks[i]) : masks[i];
    for (let f = 0; f < frameCount; f++) {
      nextFrames[f][i] = (m >> f) & 1;
    }
  }
  return nextFrames;
}

/* ── Microchip Circuit Model, SNBT Serialization & Layout Validation ── */

/**
 * Compute pixel footprint matching LogicPortHolder.size() & LogicSequencerConfig.size()
 * in Little Big Redstone 26.1.2.
 */
export function componentPixelSize(logic) {
  if (logic.type === 'little_big_redstone:sequencer') {
    return { w: 32, h: 16, inPorts: logic.config.reset_port ? 2 : 1, outPorts: 1 };
  }
  let inPorts = 0;
  let outPorts = 0;
  switch (logic.type) {
    case 'little_big_redstone:battery':
      inPorts = 0; outPorts = 1; break;
    case 'little_big_redstone:io':
      inPorts = logic.config.input ? 0 : 1;
      outPorts = logic.config.input ? 1 : 0;
      break;
    case 'little_big_redstone:tag':
      inPorts = logic.config.input ? 0 : 1;
      outPorts = logic.config.input ? 1 : 0;
      break;
    case 'little_big_redstone:not_gate':
      inPorts = 1; outPorts = 1; break;
    case 'little_big_redstone:or_gate':
    case 'little_big_redstone:nor_gate':
      inPorts = logic.config.input_count; outPorts = 1; break;
    case 'little_big_redstone:selector':
      inPorts = logic.config.mode === 'counter' ? 2 : logic.config.outputs;
      outPorts = logic.config.outputs;
      break;
    default:
      inPorts = 1; outPorts = 1; break;
  }
  const maxPorts = Math.max(inPorts, outPorts);
  return {
    w: 16,
    h: Math.max(1, Math.floor(maxPorts / 2)) * 16,
    inPorts,
    outPorts,
  };
}

export function componentPortCounts(logic) {
  if (logic.type === 'little_big_redstone:sequencer') {
    return { inPorts: logic.config.reset_port ? 2 : 1, outPorts: 1 };
  }
  const s = componentPixelSize(logic);
  return { inPorts: s.inPorts, outPorts: s.outPorts };
}

/**
 * Mirrors Microchip.Immutable.isValid(MicrochipSize) from Little Big Redstone 26.1.2.
 * Returns { valid: boolean, errors: string[] }.
 */
export function validateMicrochipModel(model) {
  const errors = [];
  const slotMap = new Map();
  const boxes = [];

  for (const entry of model.components) {
    if (slotMap.has(entry.slot)) {
      errors.push(`Duplicate component slot ${entry.slot}`);
    }
    slotMap.set(entry.slot, entry);

    const { w, h } = componentPixelSize(entry.logic);
    if (entry.x < 0 || entry.y < 0 || entry.x + w > BOARD_WIDTH || entry.y + h > BOARD_HEIGHT) {
      errors.push(`Slot ${entry.slot} (${entry.logic.type}) out of board bounds at (${entry.x},${entry.y},${w}x${h})`);
    }
    const box = { slot: entry.slot, x0: entry.x, y0: entry.y, x1: entry.x + w, y1: entry.y + h };
    for (const other of boxes) {
      if (box.x0 < other.x1 && box.x1 > other.x0 && box.y0 < other.y1 && box.y1 > other.y0) {
        errors.push(`Slot ${box.slot} overlaps slot ${other.slot}`);
      }
    }
    boxes.push(box);
  }

  const seenWires = new Set();
  for (const wire of model.wires) {
    const key = `${wire.output.slot}:${wire.output.index}->${wire.input.slot}:${wire.input.index}`;
    if (seenWires.has(key)) {
      errors.push(`Duplicate wire ${key}`);
    }
    seenWires.add(key);

    const outEntry = slotMap.get(wire.output.slot);
    const inEntry = slotMap.get(wire.input.slot);
    if (!outEntry) { errors.push(`Wire references missing output slot ${wire.output.slot}`); continue; }
    if (!inEntry) { errors.push(`Wire references missing input slot ${wire.input.slot}`); continue; }

    const outPorts = componentPortCounts(outEntry.logic).outPorts;
    const inPorts = componentPortCounts(inEntry.logic).inPorts;
    if (wire.output.index < 0 || wire.output.index >= outPorts) {
      errors.push(`Wire output port ${wire.output.index} out of range [0..${outPorts - 1}] on slot ${wire.output.slot}`);
    }
    if (wire.input.index < 0 || wire.input.index >= inPorts) {
      errors.push(`Wire input port ${wire.input.index} out of range [0..${inPorts - 1}] on slot ${wire.input.slot}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function snbtString(s) {
  return `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function serializeSnbtValue(val) {
  if (val && typeof val === 'object' && '__snbtRaw' in val) {
    return val.__snbtRaw;
  }
  if (typeof val === 'boolean') return val ? '1b' : '0b';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'string') return snbtString(val);
  if (Array.isArray(val)) {
    return `[${val.map(serializeSnbtValue).join(',')}]`;
  }
  if (val && typeof val === 'object') {
    const keys = Object.keys(val).sort();
    return `{${keys.map((k) => `${k}:${serializeSnbtValue(val[k])}`).join(',')}}`;
  }
  throw new Error(`Unsupported SNBT value: ${val}`);
}

export function serializeMicrochipSnbt(model) {
  return serializeSnbtValue({
    components: model.components,
    wires: model.wires,
  });
}

/**
 * Build the Clock Microchip circuit model + SNBT.
 * Battery(15) -> Sequencer(weak, delay=ticksL, auto_reset=true) -> Selector(counter, outputs=N, pass_signal=false, port 1 = increment) -> N Tag emitters.
 */
export function buildClockCircuit({ frameCount, ticksPerFrame, prefix }) {
  const n = Math.max(MIN_FRAMES, Math.min(MAX_FRAMES, frameCount));
  const ticks = Math.max(1, Math.min(200, Math.round(ticksPerFrame)));
  const cleanPrefix = sanitizePrefix(prefix);

  const selectorH = Math.max(1, Math.floor(n / 2)) * 16;
  const selectorY = Math.floor((BOARD_HEIGHT - selectorH) / 2);

  const components = [
    {
      slot: 0,
      x: 32,
      y: 120,
      logic: {
        type: 'little_big_redstone:battery',
        config: { signal_strength: 15 },
      },
    },
    {
      slot: 1,
      x: 80,
      y: 120,
      logic: {
        type: 'little_big_redstone:sequencer',
        config: {
          auto_reset: true,
          delay: { __snbtRaw: `${ticks}L` },
          mode: 'weak',
          reset_port: false,
        },
      },
    },
    {
      slot: 2,
      x: 160,
      y: selectorY,
      logic: {
        type: 'little_big_redstone:selector',
        config: {
          mode: 'counter',
          outputs: n,
          pass_signal: false,
        },
      },
    },
  ];

  const wires = [
    { output: { slot: 0, index: 0 }, input: { slot: 1, index: 0 } },
    // LogicSelector COUNTER mode: input 0 = decrement, input 1 = increment!
    { output: { slot: 1, index: 0 }, input: { slot: 2, index: 1 } },
  ];

  const pitch = n <= 8 ? 28 : 24;
  const totalTagH = (n - 1) * pitch + 16;
  const startY = Math.floor((BOARD_HEIGHT - totalTagH) / 2);

  for (let f = 0; f < n; f++) {
    const slot = 3 + f;
    components.push({
      slot,
      x: 272,
      y: startY + f * pitch,
      logic: {
        type: 'little_big_redstone:tag',
        config: {
          global: true,
          input: false, // Emitter
          label: tagLabelForFrame(cleanPrefix, f),
          threshold: 1,
        },
      },
    });
    wires.push({
      output: { slot: 2, index: f },
      input: { slot, index: 0 },
    });
  }

  const model = { components, wires };
  const check = validateMicrochipModel(model);
  if (!check.valid) {
    throw new Error(`Invalid clock circuit: ${check.errors.join('; ')}`);
  }

  return {
    programName: programNameForClock(cleanPrefix),
    model,
    snbt: serializeMicrochipSnbt(model),
    wireCount: wires.length,
    tagLabels: Array.from({ length: n }, (_, f) => tagLabelForFrame(cleanPrefix, f)),
    ticksPerFrame: ticks,
    frameCount: n,
  };
}

/**
 * Build the minimal circuit model + SNBT for a single animated pixel bitmask.
 */
export function buildPatternCircuit({ mask, frameCount, prefix, facing, diskIndex }) {
  const n = Math.max(MIN_FRAMES, Math.min(MAX_FRAMES, frameCount));
  const cleanPrefix = sanitizePrefix(prefix);
  const ioDir = (WALL_FACINGS[facing] || WALL_FACINGS.south).ioDirection;

  const onFrames = [];
  const offFrames = [];
  for (let f = 0; f < n; f++) {
    if ((mask >> f) & 1) onFrames.push(f);
    else offFrames.push(f);
  }

  // Pick the smaller branch so we use <= 5 Tag sensors per Microchip
  const useInverted = offFrames.length < onFrames.length;
  const activeFrames = useInverted ? offFrames : onFrames;
  const k = activeFrames.length;

  let gateType = 'direct'; // 'direct' | 'not' | 'or' | 'nor'
  if (!useInverted && k === 1) gateType = 'direct';
  else if (useInverted && k === 1) gateType = 'not';
  else if (!useInverted) gateType = 'or';
  else gateType = 'nor';

  const components = [];
  const wires = [];

  const ioLogic = {
    type: 'little_big_redstone:io',
    config: {
      direction: ioDir,
      input: false, // Output
      power_type: 'weak',
      signal_comparison: 'greater_than_or_equal_to',
      signal_strength: 15,
    },
  };

  if (gateType === 'direct') {
    components.push({
      slot: 0,
      x: 96,
      y: 120,
      logic: {
        type: 'little_big_redstone:tag',
        config: {
          global: true,
          input: true, // Sensor
          label: tagLabelForFrame(cleanPrefix, activeFrames[0]),
          threshold: 1,
        },
      },
    });
    components.push({
      slot: 1,
      x: 240,
      y: 120,
      logic: ioLogic,
    });
    wires.push({ output: { slot: 0, index: 0 }, input: { slot: 1, index: 0 } });
  } else if (gateType === 'not') {
    components.push({
      slot: 0,
      x: 80,
      y: 120,
      logic: {
        type: 'little_big_redstone:tag',
        config: {
          global: true,
          input: true,
          label: tagLabelForFrame(cleanPrefix, activeFrames[0]),
          threshold: 1,
        },
      },
    });
    components.push({
      slot: 1,
      x: 192,
      y: 120,
      logic: {
        type: 'little_big_redstone:not_gate',
      },
    });
    components.push({
      slot: 2,
      x: 304,
      y: 120,
      logic: ioLogic,
    });
    wires.push({ output: { slot: 0, index: 0 }, input: { slot: 1, index: 0 } });
    wires.push({ output: { slot: 1, index: 0 }, input: { slot: 2, index: 0 } });
  } else {
    const pitch = 32;
    const totalH = (k - 1) * pitch + 16;
    const startY = Math.floor((BOARD_HEIGHT - totalH) / 2);

    for (let i = 0; i < k; i++) {
      components.push({
        slot: i,
        x: 80,
        y: startY + i * pitch,
        logic: {
          type: 'little_big_redstone:tag',
          config: {
            global: true,
            input: true,
            label: tagLabelForFrame(cleanPrefix, activeFrames[i]),
            threshold: 1,
          },
        },
      });
    }

    const gateH = Math.max(1, Math.floor(k / 2)) * 16;
    const gateSlot = k;
    components.push({
      slot: gateSlot,
      x: 208,
      y: Math.floor((BOARD_HEIGHT - gateH) / 2),
      logic: {
        type: gateType === 'or' ? 'little_big_redstone:or_gate' : 'little_big_redstone:nor_gate',
        config: { input_count: k },
      },
    });

    const ioSlot = k + 1;
    components.push({
      slot: ioSlot,
      x: 320,
      y: 120,
      logic: ioLogic,
    });

    for (let i = 0; i < k; i++) {
      wires.push({ output: { slot: i, index: 0 }, input: { slot: gateSlot, index: i } });
    }
    wires.push({ output: { slot: gateSlot, index: 0 }, input: { slot: ioSlot, index: 0 } });
  }

  const model = { components, wires };
  const check = validateMicrochipModel(model);
  if (!check.valid) {
    throw new Error(`Invalid pattern circuit (mask ${mask}): ${check.errors.join('; ')}`);
  }

  const dye = DYE_COLORS[diskIndex % DYE_COLORS.length];
  const bitString = Array.from({ length: n }, (_, f) => ((mask >> f) & 1) ? '1' : '0').join('');

  return {
    diskIndex,
    programName: programNameForDisk(cleanPrefix, diskIndex),
    mask,
    bitString,
    onFrames,
    offFrames,
    gateType,
    activeFrames,
    tagLabels: activeFrames.map((f) => tagLabelForFrame(cleanPrefix, f)),
    dye,
    overflowColor: diskIndex >= DYE_COLORS.length,
    model,
    snbt: serializeMicrochipSnbt(model),
    wireCount: wires.length,
  };
}

/**
 * Full compilation of a W x H x N binary lamp animation into:
 *  - Clock circuit
 *  - Deduplicated Floppy Disk patterns sorted by pixel count
 *  - Per-pixel map (-1 = static OFF, -2 = static ON, >= 0 = diskIndex)
 *  - Exact survival material list (blocks + logic components + redstone bits)
 */
export function compileAnimation({
  frames,
  width,
  height,
  ticksPerFrame = 6,
  prefix = 'lamp',
  facing = 'south',
  colorCodeMicrochips = true,
}) {
  const frameCount = frames.length;
  if (frameCount < MIN_FRAMES || frameCount > MAX_FRAMES) {
    throw new Error(`Frame count must be between ${MIN_FRAMES} and ${MAX_FRAMES} (got ${frameCount})`);
  }

  const fullMask = (1 << frameCount) - 1;
  const totalPixels = width * height;
  const maskCounts = new Map();
  const pixelMasks = new Uint16Array(totalPixels);

  let staticOffCount = 0;
  let staticOnCount = 0;
  let animatedCount = 0;

  for (let i = 0; i < totalPixels; i++) {
    let m = 0;
    for (let f = 0; f < frameCount; f++) {
      if (frames[f][i]) m |= (1 << f);
    }
    pixelMasks[i] = m;
    if (m === 0) staticOffCount++;
    else if (m === fullMask) staticOnCount++;
    else {
      animatedCount++;
      maskCounts.set(m, (maskCounts.get(m) || 0) + 1);
    }
  }

  // Sort unique animated patterns by pixel count descending (tie-break by mask)
  const sortedMasks = Array.from(maskCounts.entries())
    .sort((a, b) => (b[1] - a[1]) || (a[0] - b[0]));

  const maskToDiskIndex = new Map();
  const disks = sortedMasks.map(([mask, pixelCount], idx) => {
    maskToDiskIndex.set(mask, idx);
    const circuit = buildPatternCircuit({ mask, frameCount, prefix, facing, diskIndex: idx });
    const chipBlockId = colorCodeMicrochips && idx < DYE_COLORS.length
      ? `little_big_redstone:${circuit.dye.id}_microchip`
      : 'little_big_redstone:red_microchip';
    const chipColorLabel = colorCodeMicrochips && idx < DYE_COLORS.length
      ? `${circuit.dye.label} Microchip`
      : 'Red Microchip';
    return {
      ...circuit,
      pixelCount,
      chipBlockId,
      chipColorLabel,
    };
  });

  // Pixel assignment map: -1 = static OFF, -2 = static ON, 0..K-1 = diskIndex
  const pixelDiskMap = new Int16Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    const m = pixelMasks[i];
    if (m === 0) pixelDiskMap[i] = -1;
    else if (m === fullMask) pixelDiskMap[i] = -2;
    else pixelDiskMap[i] = maskToDiskIndex.get(m);
  }

  const clock = buildClockCircuit({ frameCount, ticksPerFrame, prefix });

  // Tally exact survival materials
  const blockCounts = new Map();
  const addBlock = (id, label, count, hex) => {
    if (count <= 0) return;
    const prev = blockCounts.get(id);
    if (prev) prev.count += count;
    else blockCounts.set(id, { id, label, count, hex });
  };

  addBlock('minecraft:redstone_lamp', 'Redstone Lamp', totalPixels, '#c98a3a');
  addBlock('minecraft:redstone_block', 'Block of Redstone (static ON)', staticOnCount, '#b8251e');

  // Clock Microchip (+1 White Microchip or Red Microchip by hand)
  addBlock('little_big_redstone:red_microchip', 'Red Microchip (wall + clock)', 1, '#d93829');
  for (const d of disks) {
    const hex = colorCodeMicrochips && !d.overflowColor ? d.dye.hex : '#d93829';
    addBlock(d.chipBlockId, d.chipColorLabel, d.pixelCount, hex);
  }

  // Logic components needed in Logic Array to stamp Clock + all animated wall Microchips
  const logicCounts = {
    battery: 1,
    sequencer: 1,
    selector: 1,
    tag: frameCount, // Clock emitters
    io: 0,
    or_gate: 0,
    nor_gate: 0,
    not_gate: 0,
    redstone_bit: clock.wireCount,
  };

  for (const d of disks) {
    logicCounts.tag += d.activeFrames.length * d.pixelCount;
    logicCounts.io += d.pixelCount;
    if (d.gateType === 'or') logicCounts.or_gate += d.pixelCount;
    else if (d.gateType === 'nor') logicCounts.nor_gate += d.pixelCount;
    else if (d.gateType === 'not') logicCounts.not_gate += d.pixelCount;
    logicCounts.redstone_bit += d.wireCount * d.pixelCount;
  }

  const logicItems = [
    { id: 'little_big_redstone:tag', label: 'Tag', count: logicCounts.tag },
    { id: 'little_big_redstone:io', label: 'I/O Port', count: logicCounts.io },
    { id: 'little_big_redstone:redstone_bit', label: 'Redstone Bit (wires)', count: logicCounts.redstone_bit },
    { id: 'little_big_redstone:or_gate', label: 'OR Gate', count: logicCounts.or_gate },
    { id: 'little_big_redstone:nor_gate', label: 'NOR Gate', count: logicCounts.nor_gate },
    { id: 'little_big_redstone:not_gate', label: 'NOT Gate', count: logicCounts.not_gate },
    { id: 'little_big_redstone:battery', label: 'Battery (clock)', count: logicCounts.battery },
    { id: 'little_big_redstone:sequencer', label: 'Sequencer (clock)', count: logicCounts.sequencer },
    { id: 'little_big_redstone:selector', label: 'Selector (clock)', count: logicCounts.selector },
    { id: 'little_big_redstone:red_floppy_disk', label: 'Floppy Disk (1 reusable)', count: 1 },
  ].filter((item) => item.count > 0);

  return {
    width,
    height,
    frameCount,
    ticksPerFrame,
    fps: +(20 / ticksPerFrame).toFixed(2),
    prefix: sanitizePrefix(prefix),
    facing: (WALL_FACINGS[facing] || WALL_FACINGS.south).id,
    colorCodeMicrochips,
    staticOffCount,
    staticOnCount,
    animatedCount,
    pixelDiskMap,
    disks,
    clock,
    blocks: Array.from(blockCounts.values()),
    logicItems,
  };
}

/* ── Building Gadgets 2 (ATM11 / MC 26.1.2) JSON Exporter ── */

/**
 * Exports the 2-block-thick Redstone Lamp Wall + static Redstone Blocks + Microchip shells
 * as a single ATM11-verified Building Gadgets 2 Template Manager JSON object.
 *
 * BG2 statelist index order (verified in ATM11): (z * sy + y) * sx + x.
 */
export function buildBg2Json(compiled) {
  const { width: W, height: H, facing, pixelDiskMap, disks, prefix } = compiled;

  let sx, sy, sz;
  if (facing === 'south' || facing === 'north') {
    sx = W; sy = H; sz = 2;
  } else if (facing === 'east' || facing === 'west') {
    sx = 2; sy = H; sz = W;
  } else {
    // Floor ('up'): X = col (0..W-1), Z = row (0..H-1), Y = 0 (backing), Y = 1 (lamps)
    sx = W; sy = 2; sz = H;
  }

  const volume = sx * sy * sz;
  if (volume > BG2_MAX_VOLUME) {
    throw new Error(`Wall bounding volume (${volume.toLocaleString()}) exceeds ATM11 BG2 limit (${BG2_MAX_VOLUME.toLocaleString()})`);
  }

  const stateList = new Int32Array(volume); // 0-filled
  const blockStateMap = [];
  const stateMap = new Map();
  const itemCounts = new Map();

  const stateIdx = (id) => {
    let idx = stateMap.get(id);
    if (idx === undefined) {
      idx = blockStateMap.length;
      stateMap.set(id, idx);
      blockStateMap.push(id);
    }
    return idx;
  };

  // Reserve 0 = air if any static OFF pixels exist
  if (compiled.staticOffCount > 0) {
    stateIdx('minecraft:air');
  }

  const setCell = (lx, ly, lz, id) => {
    const idx = (lz * sy + ly) * sx + lx;
    stateList[idx] = stateIdx(id);
    itemCounts.set(id, (itemCounts.get(id) || 0) + 1);
  };

  for (let row = 0; row < H; row++) {
    const ly = H - 1 - row;
    for (let col = 0; col < W; col++) {
      const pIdx = row * W + col;
      const dIdx = pixelDiskMap[pIdx];
      let backId = null;
      if (dIdx === -2) backId = 'minecraft:redstone_block';
      else if (dIdx >= 0) backId = disks[dIdx].chipBlockId;

      if (facing === 'south') {
        // Front lamps at Z=1, backing at Z=0, col->+X
        setCell(col, ly, 1, 'minecraft:redstone_lamp');
        if (backId) setCell(col, ly, 0, backId);
      } else if (facing === 'north') {
        // Front lamps at Z=0, backing at Z=1, col->-X
        const lx = W - 1 - col;
        setCell(lx, ly, 0, 'minecraft:redstone_lamp');
        if (backId) setCell(lx, ly, 1, backId);
      } else if (facing === 'east') {
        // Front lamps at X=1, backing at X=0, col->-Z
        const lz = W - 1 - col;
        setCell(1, ly, lz, 'minecraft:redstone_lamp');
        if (backId) setCell(0, ly, lz, backId);
      } else if (facing === 'west') {
        // Front lamps at X=0, backing at X=1, col->+Z
        setCell(0, ly, col, 'minecraft:redstone_lamp');
        if (backId) setCell(1, ly, col, backId);
      } else {
        // Floor ('up'): lamps at Y=1, backing at Y=0, col->+X, row->+Z
        setCell(col, 1, row, 'minecraft:redstone_lamp');
        if (backId) setCell(col, 0, row, backId);
      }
    }
  }

  const bsmStr = blockStateMap.map((id) => `{Name:"${id}"}`).join(',');
  const statePosArrayList = `{blockstatemap:[${bsmStr}],endpos:{X:${sx - 1},Y:${sy - 1},Z:${sz - 1}},startpos:{X:0,Y:0,Z:0},statelist:[I;${stateList.join(',')}]}`;

  const requiredItems = {};
  for (const [id, count] of itemCounts.entries()) {
    requiredItems[id] = count;
  }

  return {
    name: `${prefix}_${W}x${H}_${facing}`.slice(0, 48),
    statePosArrayList,
    requiredItems,
    dims: { sx, sy, sz, volume },
  };
}

/**
 * Build a human-readable README.txt included inside the downloaded Floppy Disk .zip bundle.
 */
export function buildBundleReadme(compiled) {
  const lines = [
    `Lamp Studio — Little Big Redstone Animation Bundle`,
    `==================================================`,
    `Project prefix : ${compiled.prefix}`,
    `Lamp wall size : ${compiled.width} x ${compiled.height} (${compiled.frameCount} frames @ ${compiled.ticksPerFrame} ticks/frame ≈ ${compiled.fps} FPS)`,
    `Wall facing    : ${WALL_FACINGS[compiled.facing].label} (Microchip I/O outputs ${WALL_FACINGS[compiled.facing].ioDirection.toUpperCase()} with WEAK power)`,
    `Unique disks   : ${compiled.disks.length} pixel disks + 1 clock disk`,
    ``,
    `HOW TO INSTALL IN MINECRAFT (ATM11 / Little Big Redstone 26.1.2):`,
    `1. Extract all .snbt files from this ZIP into your Minecraft instance folder:`,
    `     <minecraft-instance>/little_big_redstone/microchips/`,
    `2. Paste the Lamp Wall + Microchips using the Building Gadgets 2 JSON.`,
    `   (Or build it by hand using the Back-View Stamp Map.)`,
    `3. Place ONE extra Microchip anywhere nearby BY HAND (this is your Clock).`,
    `   - Hold any Floppy Disk and Right-Click in the air to open the program loader.`,
    `   - Type "${compiled.clock.programName}" and click Load.`,
    `   - Right-click your Clock Microchip with that Floppy Disk (have a Logic Array with parts in your inventory).`,
    `4. For each pixel disk below, load it onto your Floppy Disk and right-click`,
    `   the matching Microchips on the back of your wall:`,
    ``,
  ];

  for (const d of compiled.disks) {
    const gateDesc = d.gateType === 'direct'
      ? `Tag(${d.tagLabels[0]}) -> IO`
      : d.gateType === 'not'
        ? `Tag(${d.tagLabels[0]}) -> NOT -> IO`
        : `${d.tagLabels.length} Tags (${d.tagLabels.join(', ')}) -> ${d.gateType.toUpperCase()} -> IO`;
    lines.push(
      `   - ${d.programName}.snbt  |  ${d.chipColorLabel.padEnd(20)} | ${String(d.pixelCount).padStart(4)} px | pattern ${d.bitString} | ${gateDesc}`
    );
  }

  lines.push(``, `TOTAL LOGIC ARRAY PARTS NEEDED:`);
  for (const item of compiled.logicItems) {
    lines.push(`   - ${String(item.count).padStart(5)} x ${item.label}`);
  }
  lines.push(``);
  return lines.join('\n');
}
