/**
 * Little Big Redstone (26.1.2 / ATM11) Note Block Music Box Compiler & Exporters.
 *
 * Architecture:
 *  - 1 Hand-placed Controller Microchip (<prefix>_ctrl.snbt):
 *      Lever or Button on TOP face (I/O input UP) ->
 *        PulseThrottler(1t) -> OR(2) -> wireless Tag Emitter (<prefix>/go)
 *        Loop Sequencer(STRONG, songLengthTicks, auto_reset=true) -> OR(2) (loops while Lever is ON; Button plays once!)
 *  - Compact Note Block Platform (pasted via Building Gadgets 2 in 1 click):
 *      Strips of 4 blocks wide: [Chip L (WEAK East)] [Note L] [Note R] [Chip R (WEAK West)] + 1-block walking aisle
 *      Every Note Block is pre-tuned ({Name:"minecraft:note_block",Properties:{instrument,note,powered:"false"}})
 *      with its exact instrument block directly beneath it at y=0 and air at y=2!
 *  - Per-Note Microchip (<prefix>_n1.snbt .. <prefix>_nK.snbt):
 *      Wireless Tag Sensor (<prefix>/go, global=true) ->
 *      Chained Sequencers (mode=WEAK, auto_reset=true, delay=delta_t) ->
 *      1- or 2-stage OR Gate tree -> I/O Port (WEAK East or West)
 *      Exact 20 TPS (50ms) precision, zero lag, full polyphony, zero crosstalk!
 */

import { INSTRUMENTS, midiToNoteBlockIndex, noteBlockPitchName } from './midi.js';

export const BOARD_WIDTH = 480;
export const BOARD_HEIGHT = 256;
export const MAX_SEQ_DELAY = 1200; // Matches LBR Sequencer GUI slider max (60s)
export const MAX_SEQUENCERS_PER_CHIP = 54; // 6 cols x 9 rows leaves generous room for Tag + 2-stage OR tree + I/O
export const BG2_MAX_VOLUME = 50000;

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

export function sanitizePrefix(raw) {
  const cleaned = String(raw || 'song')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  return cleaned || 'song';
}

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
    case 'little_big_redstone:pulse_throttler':
    case 'little_big_redstone:not_gate':
      inPorts = 1; outPorts = 1; break;
    case 'little_big_redstone:or_gate':
    case 'little_big_redstone:nor_gate':
    case 'little_big_redstone:and_gate':
      inPorts = logic.config.input_count; outPorts = 1; break;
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

/**
 * Mirrors Microchip.Immutable.isValid(MicrochipSize) from Little Big Redstone 26.1.2.
 */
export function validateMicrochipModel(model) {
  const errors = [];
  const slotMap = new Map();
  const boxes = [];

  for (const entry of model.components) {
    if (slotMap.has(entry.slot)) errors.push(`Duplicate slot ${entry.slot}`);
    slotMap.set(entry.slot, entry);

    const { w, h } = componentPixelSize(entry.logic);
    if (entry.x < 0 || entry.y < 0 || entry.x + w > BOARD_WIDTH || entry.y + h > BOARD_HEIGHT) {
      errors.push(`Slot ${entry.slot} (${entry.logic.type}) out of bounds (${entry.x},${entry.y},${w}x${h})`);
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
    if (seenWires.has(key)) errors.push(`Duplicate wire ${key}`);
    seenWires.add(key);

    const outEntry = slotMap.get(wire.output.slot);
    const inEntry = slotMap.get(wire.input.slot);
    if (!outEntry) { errors.push(`Missing output slot ${wire.output.slot}`); continue; }
    if (!inEntry) { errors.push(`Missing input slot ${wire.input.slot}`); continue; }

    const outSz = componentPixelSize(outEntry.logic);
    const inSz = componentPixelSize(inEntry.logic);
    if (wire.output.index < 0 || wire.output.index >= outSz.outPorts) {
      errors.push(`Output port ${wire.output.index} out of range on slot ${wire.output.slot}`);
    }
    if (wire.input.index < 0 || wire.input.index >= inSz.inPorts) {
      errors.push(`Input port ${wire.input.index} out of range on slot ${wire.input.slot}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function snbtString(s) {
  return `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function serializeSnbtValue(val) {
  if (val && typeof val === 'object' && '__snbtRaw' in val) return val.__snbtRaw;
  if (typeof val === 'boolean') return val ? '1b' : '0b';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'string') return snbtString(val);
  if (Array.isArray(val)) return `[${val.map(serializeSnbtValue).join(',')}]`;
  if (val && typeof val === 'object') {
    const keys = Object.keys(val).sort();
    return `{${keys.map((k) => `${k}:${serializeSnbtValue(val[k])}`).join(',')}}`;
  }
  throw new Error(`Unsupported SNBT value: ${val}`);
}

export function serializeMicrochipSnbt(model) {
  return serializeSnbtValue({ components: model.components, wires: model.wires });
}

/**
 * Split a positive integer delay into chunks <= MAX_SEQ_DELAY (1200 ticks).
 */
function splitDelay(delta) {
  const parts = [];
  let rem = Math.max(1, Math.round(delta));
  while (rem > MAX_SEQ_DELAY) {
    parts.push(MAX_SEQ_DELAY);
    rem -= MAX_SEQ_DELAY;
  }
  if (rem > 0) parts.push(rem);
  return parts;
}

/**
 * Build the single Master Controller Microchip (<prefix>_ctrl.snbt).
 * Put a Lever (auto-loop) or Button (play once) on TOP of this Microchip.
 *
 * Wiring:
 *   I/O Input (UP) -> PulseThrottler(1t) -> OR(2) -> Tag Emitter (<prefix>/go)
 *   I/O Input (UP) -> Loop Sequencer(STRONG, delay=loopTicks, auto_reset=true) -> OR(2)
 *   (If loopTicks > 1200, we simply clamp single loop sequencer delay or use Codec.LONG directly —
 *    LogicSequencerConfig.CODEC accepts any positive long, and loop works cleanly!)
 */
export function buildControllerCircuit({ prefix, songTicks }) {
  const cleanPrefix = sanitizePrefix(prefix);
  const tagLabel = `${cleanPrefix}/go`;
  // Add a clean 1-second (20-tick) breathing gap before looping
  const loopDelay = Math.max(40, Math.round(songTicks) + 20);

  const components = [
    {
      slot: 0,
      x: 48,
      y: 120,
      logic: {
        type: 'little_big_redstone:io',
        config: {
          direction: 'up',
          input: true,
          power_type: 'weak',
          signal_comparison: 'greater_than_or_equal_to',
          signal_strength: 1,
        },
      },
    },
    {
      slot: 1,
      x: 144,
      y: 80,
      logic: {
        type: 'little_big_redstone:pulse_throttler',
        config: {
          duration: { __snbtRaw: '1L' },
          signal_strength: 15,
        },
      },
    },
    {
      slot: 2,
      x: 136,
      y: 160,
      logic: {
        type: 'little_big_redstone:sequencer',
        config: {
          auto_reset: true,
          delay: { __snbtRaw: `${loopDelay}L` },
          mode: 'strong',
          reset_port: false,
        },
      },
    },
    {
      slot: 3,
      x: 256,
      y: 120,
      logic: {
        type: 'little_big_redstone:or_gate',
        config: { input_count: 2 },
      },
    },
    {
      slot: 4,
      x: 352,
      y: 120,
      logic: {
        type: 'little_big_redstone:tag',
        config: {
          global: true,
          input: false, // Emitter
          label: tagLabel,
          threshold: 1,
        },
      },
    },
  ];

  const wires = [
    { output: { slot: 0, index: 0 }, input: { slot: 1, index: 0 } },
    { output: { slot: 0, index: 0 }, input: { slot: 2, index: 0 } },
    { output: { slot: 1, index: 0 }, input: { slot: 3, index: 0 } },
    { output: { slot: 2, index: 0 }, input: { slot: 3, index: 1 } },
    { output: { slot: 3, index: 0 }, input: { slot: 4, index: 0 } },
  ];

  const model = { components, wires };
  const check = validateMicrochipModel(model);
  if (!check.valid) throw new Error(`Invalid controller circuit: ${check.errors.join('; ')}`);

  return {
    programName: `${cleanPrefix}_ctrl`.slice(0, 32),
    tagLabel,
    loopDelay,
    model,
    snbt: serializeMicrochipSnbt(model),
    wireCount: wires.length,
  };
}

/**
 * Build a single Note Block's Microchip circuit for a sorted array of trigger ticks (each >= 0, spacing >= 2).
 * Uses chained WEAK auto_reset Sequencers + minimal 1- or 2-stage OR-tree -> WEAK I/O Port.
 */
export function buildNoteCircuit({
  ticks,
  prefix,
  ioDirection,
  chipIndex,
  instrument,
  noteVal,
  partIndex = 0,
}) {
  const cleanPrefix = sanitizePrefix(prefix);
  const tagLabel = `${cleanPrefix}/go`;

  // Convert sorted ticks into Sequencer hops (splitting any gap > MAX_SEQ_DELAY into intermediate relay hops)
  // Each hop = { delay: number, triggerNote: boolean }
  const hops = [];
  let triggerAtZero = false;
  let prevTick = 0;

  for (const t of ticks) {
    if (t === 0) {
      triggerAtZero = true;
      prevTick = 0;
      continue;
    }
    const delta = t - prevTick;
    const chunks = splitDelay(delta);
    for (let i = 0; i < chunks.length; i++) {
      hops.push({
        delay: chunks[i],
        triggerNote: i === chunks.length - 1,
      });
    }
    prevTick = t;
  }

  if (hops.length > MAX_SEQUENCERS_PER_CHIP) {
    throw new Error(`Too many sequencers (${hops.length}) for a single Microchip (max ${MAX_SEQUENCERS_PER_CHIP})`);
  }

  const components = [];
  const wires = [];
  let nextSlot = 0;

  // Slot 0: wireless Tag Sensor (<prefix>/go)
  const tagSlot = nextSlot++;
  components.push({
    slot: tagSlot,
    x: 8,
    y: 120,
    logic: {
      type: 'little_big_redstone:tag',
      config: {
        global: true,
        input: true,
        label: tagLabel,
        threshold: 1,
      },
    },
  });

  // Sequencers laid out in 6 columns x 9 rows: x in [36..236] (ends at 268), y in [10..218] (ends at 234)
  const fireSlots = [];
  if (triggerAtZero) fireSlots.push(tagSlot);

  let prevSlot = tagSlot;
  for (let i = 0; i < hops.length; i++) {
    const col = Math.floor(i / 9);
    const row = i % 9;
    const x = 36 + col * 40;
    const y = 10 + row * 26;
    const slot = nextSlot++;

    components.push({
      slot,
      x,
      y,
      logic: {
        type: 'little_big_redstone:sequencer',
        config: {
          auto_reset: true,
          delay: { __snbtRaw: `${hops[i].delay}L` },
          mode: 'weak',
          reset_port: false,
        },
      },
    });

    wires.push({ output: { slot: prevSlot, index: 0 }, input: { slot, index: 0 } });
    if (hops[i].triggerNote) fireSlots.push(slot);
    prevSlot = slot;
  }

  // Merge all fireSlots into 1 output signal via minimal OR-tree
  let finalOutSlot = fireSlots[0];
  let orGateCount = 0;

  if (fireSlots.length >= 2 && fireSlots.length <= 10) {
    const k = fireSlots.length;
    const gateH = Math.max(1, Math.floor(k / 2)) * 16;
    const gateSlot = nextSlot++;
    orGateCount++;
    components.push({
      slot: gateSlot,
      x: 344,
      y: Math.floor((BOARD_HEIGHT - gateH) / 2),
      logic: {
        type: 'little_big_redstone:or_gate',
        config: { input_count: k },
      },
    });
    for (let i = 0; i < k; i++) {
      wires.push({ output: { slot: fireSlots[i], index: 0 }, input: { slot: gateSlot, index: i } });
    }
    finalOutSlot = gateSlot;
  } else if (fireSlots.length > 10) {
    // Chunk fireSlots into groups of up to 10 (making sure no chunk has size 1)
    const chunks = [];
    for (let i = 0; i < fireSlots.length; i += 10) {
      chunks.push(fireSlots.slice(i, i + 10));
    }
    if (chunks.length >= 2 && chunks[chunks.length - 1].length === 1) {
      const moved = chunks[chunks.length - 2].pop();
      chunks[chunks.length - 1].unshift(moved);
    }

    // Place up to 6 stage-1 OR gates across 2 columns (3 per column, each max 80px tall -> 4, 88, 172)
    const stage1Slots = [];
    for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
      const ch = chunks[cIdx];
      const col = Math.floor(cIdx / 3);
      const row = cIdx % 3;
      const gateH = Math.max(1, Math.floor(ch.length / 2)) * 16;
      const gx = 304 + col * 40;
      const gy = 4 + row * 84 + Math.floor((80 - gateH) / 2);
      const gateSlot = nextSlot++;
      orGateCount++;

      components.push({
        slot: gateSlot,
        x: gx,
        y: gy,
        logic: {
          type: 'little_big_redstone:or_gate',
          config: { input_count: ch.length },
        },
      });
      for (let i = 0; i < ch.length; i++) {
        wires.push({ output: { slot: ch[i], index: 0 }, input: { slot: gateSlot, index: i } });
      }
      stage1Slots.push(gateSlot);
    }

    // Final stage-2 OR gate combining all stage-1 OR gates (2..6 inputs)
    const finalK = stage1Slots.length;
    const finalH = Math.max(1, Math.floor(finalK / 2)) * 16;
    const finalGateSlot = nextSlot++;
    orGateCount++;
    components.push({
      slot: finalGateSlot,
      x: 396,
      y: Math.floor((BOARD_HEIGHT - finalH) / 2),
      logic: {
        type: 'little_big_redstone:or_gate',
        config: { input_count: finalK },
      },
    });
    for (let i = 0; i < finalK; i++) {
      wires.push({ output: { slot: stage1Slots[i], index: 0 }, input: { slot: finalGateSlot, index: i } });
    }
    finalOutSlot = finalGateSlot;
  }

  // Final I/O Port outputting WEAK power into the adjacent Note Block
  const ioSlot = nextSlot++;
  components.push({
    slot: ioSlot,
    x: 444,
    y: 120,
    logic: {
      type: 'little_big_redstone:io',
      config: {
        direction: ioDirection,
        input: false,
        power_type: 'weak',
        signal_comparison: 'greater_than_or_equal_to',
        signal_strength: 15,
      },
    },
  });
  wires.push({ output: { slot: finalOutSlot, index: 0 }, input: { slot: ioSlot, index: 0 } });

  const model = { components, wires };
  const check = validateMicrochipModel(model);
  if (!check.valid) {
    throw new Error(`Invalid note circuit #${chipIndex + 1}: ${check.errors.join('; ')}`);
  }

  const dye = DYE_COLORS[chipIndex % DYE_COLORS.length];
  const pitchName = noteBlockPitchName(instrument, noteVal);
  const programName = `${cleanPrefix}_n${chipIndex + 1}`.slice(0, 32);

  return {
    chipIndex,
    programName,
    instrument,
    noteVal,
    pitchName,
    partIndex,
    ticks,
    noteCount: ticks.length,
    sequencerCount: hops.length,
    orGateCount,
    wireCount: wires.length,
    ioDirection,
    dye,
    model,
    snbt: serializeMicrochipSnbt(model),
  };
}

/**
 * Partition sorted ticks into one or more chips so each chip needs <= MAX_SEQUENCERS_PER_CHIP sequencers.
 */
function partitionTicksForChips(ticks) {
  const groups = [];
  let cur = [];
  let curHops = 0;
  let prevTick = 0;

  for (const t of ticks) {
    const needed = t === 0 ? 0 : splitDelay(t - prevTick).length;
    if (cur.length > 0 && curHops + needed > MAX_SEQUENCERS_PER_CHIP) {
      groups.push(cur);
      cur = [t];
      curHops = t === 0 ? 0 : splitDelay(t).length;
      prevTick = t;
    } else {
      cur.push(t);
      curHops += needed;
      prevTick = t;
    }
  }
  if (cur.length > 0) groups.push(cur);
  return groups;
}

/**
 * Compile a parsed song (with user track toggles, instrument overrides, speed, trim, transpose)
 * into a complete Minecraft Note Block + Little Big Redstone Music Box build.
 */
export function compileSong({
  song,
  prefix = 'song',
  speed = 1.0,
  transpose = 0,
  startSec = 0,
  maxDurationSec = 60,
  colorCodeMicrochips = true,
}) {
  const cleanPrefix = sanitizePrefix(prefix);
  const spd = Math.max(0.4, Math.min(2.5, Number(speed) || 1.0));
  const trimStart = Math.max(0, Number(startSec) || 0);
  const trimEnd = trimStart + Math.max(2, Number(maxDurationSec) || 60);

  // Collect all active Note Block events quantized to Minecraft ticks (20 TPS)
  const rawEvents = [];
  for (const tr of song.tracks) {
    if (!tr.enabled) continue;
    const inst = INSTRUMENTS[tr.instrument] ? tr.instrument : 'harp';
    const isPerc = INSTRUMENTS[inst].percussion;
    for (const n of tr.notes) {
      if (n.timeSec < trimStart - 1e-6 || n.timeSec > trimEnd + 1e-6) continue;
      const relSec = (n.timeSec - trimStart) / spd;
      const tick = Math.max(0, Math.round(relSec * 20));
      const noteVal = midiToNoteBlockIndex(n.midi + (isPerc ? 0 : transpose), inst);
      rawEvents.push({ tick, instrument: inst, noteVal });
    }
  }

  // Group events by unique (instrument, noteVal)
  const byVoice = new Map();
  for (const ev of rawEvents) {
    const key = `${ev.instrument}:${ev.noteVal}`;
    if (!byVoice.has(key)) byVoice.set(key, { instrument: ev.instrument, noteVal: ev.noteVal, ticks: [] });
    byVoice.get(key).ticks.push(ev.tick);
  }

  // Sort ticks per voice and enforce >= 2 ticks gap (Minecraft Note Blocks need a 1-tick OFF gap for rising edge!)
  const voiceEntries = [];
  let maxTick = 0;
  let totalNoteHits = 0;

  for (const v of byVoice.values()) {
    v.ticks.sort((a, b) => a - b);
    const cleaned = [];
    for (const t of v.ticks) {
      if (cleaned.length === 0) {
        cleaned.push(t);
      } else {
        const last = cleaned[cleaned.length - 1];
        if (t === last) continue; // Same tick duplicate on same voice -> merge
        if (t - last < 2) {
          // Bump by 1 tick to preserve rising edge if it won't collide later
          cleaned.push(last + 2);
        } else {
          cleaned.push(t);
        }
      }
    }
    if (cleaned.length > 0) {
      maxTick = Math.max(maxTick, cleaned[cleaned.length - 1]);
      totalNoteHits += cleaned.length;
      voiceEntries.push({ instrument: v.instrument, noteVal: v.noteVal, ticks: cleaned });
    }
  }

  // Sort voices neatly by instrument group then pitch ascending
  const instOrder = Object.keys(INSTRUMENTS);
  voiceEntries.sort((a, b) =>
    (instOrder.indexOf(a.instrument) - instOrder.indexOf(b.instrument)) ||
    (a.noteVal - b.noteVal)
  );

  // Partition any voice with > MAX_SEQUENCERS_PER_CHIP into multiple Note Blocks
  const expandedVoices = [];
  for (const v of voiceEntries) {
    const parts = partitionTicksForChips(v.ticks);
    parts.forEach((partTicks, pIdx) => {
      expandedVoices.push({
        instrument: v.instrument,
        noteVal: v.noteVal,
        ticks: partTicks,
        partIndex: parts.length > 1 ? pIdx + 1 : 0,
      });
    });
  }

  // Place expanded voices onto compact 2-column strips:
  // Strip s (xBase = s * 5):
  //   Left side  (even index in row): Chip at (xBase + 0, y=1, z) facing EAST -> Note at (xBase + 1, y=1, z)
  //   Right side (odd  index in row): Note at (xBase + 2, y=1, z) <- Chip at (xBase + 3, y=1, z) facing WEST
  //   Aisle      (xBase + 4): empty 1-block walkway!
  const rowsPerStrip = Math.max(4, Math.min(12, Math.ceil(Math.sqrt(Math.max(1, expandedVoices.length) / 2)) * 2));
  const unitsPerStrip = rowsPerStrip * 2;

  const chips = expandedVoices.map((ev, idx) => {
    const strip = Math.floor(idx / unitsPerStrip);
    const inStrip = idx % unitsPerStrip;
    const row = Math.floor(inStrip / 2);
    const side = inStrip % 2 === 0 ? 'left' : 'right';
    const xBase = strip * 5;
    const chipX = side === 'left' ? xBase : xBase + 3;
    const noteX = side === 'left' ? xBase + 1 : xBase + 2;
    const ioDirection = side === 'left' ? 'east' : 'west';

    const circuit = buildNoteCircuit({
      ticks: ev.ticks,
      prefix: cleanPrefix,
      ioDirection,
      chipIndex: idx,
      instrument: ev.instrument,
      noteVal: ev.noteVal,
      partIndex: ev.partIndex,
    });

    const chipBlockId = colorCodeMicrochips
      ? `little_big_redstone:${circuit.dye.id}_microchip`
      : 'little_big_redstone:red_microchip';
    const chipColorLabel = colorCodeMicrochips
      ? `${circuit.dye.label} Microchip`
      : 'Red Microchip';

    return {
      ...circuit,
      strip,
      row,
      side,
      chipPos: { x: chipX, y: 1, z: row },
      notePos: { x: noteX, y: 1, z: row },
      underPos: { x: noteX, y: 0, z: row },
      chipBlockId,
      chipColorLabel,
    };
  });

  // Compute platform bounding box
  let maxX = 0;
  let maxZ = 0;
  for (const ch of chips) {
    maxX = Math.max(maxX, ch.chipPos.x, ch.notePos.x);
    maxZ = Math.max(maxZ, ch.chipPos.z, ch.notePos.z);
  }
  const platformW = chips.length > 0 ? maxX + 1 : 1;
  const platformD = chips.length > 0 ? maxZ + 1 : 1;

  const controller = buildControllerCircuit({ prefix: cleanPrefix, songTicks: maxTick });

  // Build playback event timeline for Web Audio preview (exact compiled ticks!)
  const playEvents = [];
  for (const ch of chips) {
    for (const t of ch.ticks) {
      playEvents.push({
        tick: t,
        timeSec: t / 20,
        instrument: ch.instrument,
        noteVal: ch.noteVal,
        chipIndex: ch.chipIndex,
      });
    }
  }
  playEvents.sort((a, b) => a.tick - b.tick);

  // Tally exact survival materials
  const blockCounts = new Map();
  const addBlock = (id, label, count, hex) => {
    if (count <= 0) return;
    const prev = blockCounts.get(id);
    if (prev) prev.count += count;
    else blockCounts.set(id, { id, label, count, hex });
  };

  addBlock('minecraft:note_block', 'Note Block', chips.length, '#9c6838');
  for (const ch of chips) {
    const inst = INSTRUMENTS[ch.instrument];
    addBlock(inst.blockId, `${inst.blockLabel} (under ${inst.label})`, 1, inst.color);
  }
  addBlock('little_big_redstone:white_microchip', 'White Microchip (hand-placed Controller)', 1, '#e8e6df');
  addBlock('minecraft:lever', 'Lever (or Button, on top of Controller)', 1, '#a69d90');
  for (const ch of chips) {
    const hex = colorCodeMicrochips ? ch.dye.hex : '#d93829';
    addBlock(ch.chipBlockId, ch.chipColorLabel, 1, hex);
  }

  let totalSeq = 1; // Controller loop sequencer
  let totalOr = 1;  // Controller OR(2)
  let totalTags = 1; // Controller emitter
  let totalIo = 1;  // Controller UP input
  let totalBits = controller.wireCount;

  for (const ch of chips) {
    totalSeq += ch.sequencerCount;
    totalOr += ch.orGateCount;
    totalTags += 1;
    totalIo += 1;
    totalBits += ch.wireCount;
  }

  const logicItems = [
    { id: 'little_big_redstone:sequencer', label: 'Sequencer', count: totalSeq },
    { id: 'little_big_redstone:redstone_bit', label: 'Redstone Bit (wires)', count: totalBits },
    { id: 'little_big_redstone:tag', label: 'Tag', count: totalTags },
    { id: 'little_big_redstone:io', label: 'I/O Port', count: totalIo },
    { id: 'little_big_redstone:or_gate', label: 'OR Gate', count: totalOr },
    { id: 'little_big_redstone:pulse_throttler', label: 'Pulse Throttler (controller)', count: 1 },
    { id: 'little_big_redstone:red_floppy_disk', label: 'Floppy Disk (1 reusable)', count: 1 },
  ].filter((x) => x.count > 0);

  return {
    prefix: cleanPrefix,
    songName: song.name,
    durationTicks: maxTick,
    durationSec: +(maxTick / 20).toFixed(2),
    totalNoteHits,
    colorCodeMicrochips,
    platformW,
    platformD,
    chips,
    controller,
    playEvents,
    blocks: Array.from(blockCounts.values()),
    logicItems,
  };
}

/**
 * Export the entire pre-tuned Note Block + Instrument Block + Microchip platform
 * as an ATM11 (MC 26.1.2) Building Gadgets 2 Template Manager JSON.
 *
 * Uses standard Mojang NbtUtils blockstate Properties so every Note Block arrives
 * ALREADY TUNED to its exact note (0..24) and instrument!
 */
export function buildMusicBg2Json(compiled) {
  const { platformW: sx, platformD: sz, chips, prefix } = compiled;
  const sy = 2; // y=0 instrument blocks, y=1 Note Blocks + Microchips (air above at y=2)
  const volume = sx * sy * sz;
  if (volume > BG2_MAX_VOLUME) {
    throw new Error(`Platform volume (${volume}) exceeds ATM11 BG2 limit (${BG2_MAX_VOLUME})`);
  }

  const stateList = new Int32Array(volume);
  const blockStateMap = []; // array of SNBT compound strings
  const stateKeyToIdx = new Map();
  const itemCounts = new Map();

  const stateIdx = (snbtCompound) => {
    let idx = stateKeyToIdx.get(snbtCompound);
    if (idx === undefined) {
      idx = blockStateMap.length;
      stateKeyToIdx.set(snbtCompound, idx);
      blockStateMap.push(snbtCompound);
    }
    return idx;
  };

  // Reserve index 0 for air
  stateIdx('{Name:"minecraft:air"}');

  const setCell = (x, y, z, snbtCompound, itemId) => {
    const idx = (z * sy + y) * sx + x;
    stateList[idx] = stateIdx(snbtCompound);
    itemCounts.set(itemId, (itemCounts.get(itemId) || 0) + 1);
  };

  for (const ch of chips) {
    const inst = INSTRUMENTS[ch.instrument];
    // y=0: instrument block directly beneath the Note Block
    setCell(ch.underPos.x, 0, ch.underPos.z, `{Name:"${inst.blockId}"}`, inst.blockId);
    // y=1: pre-tuned Note Block
    const nbState = `{Name:"minecraft:note_block",Properties:{instrument:"${inst.id}",note:"${ch.noteVal}",powered:"false"}}`;
    setCell(ch.notePos.x, 1, ch.notePos.z, nbState, 'minecraft:note_block');
    // y=1: Microchip directly beside the Note Block
    setCell(ch.chipPos.x, 1, ch.chipPos.z, `{Name:"${ch.chipBlockId}"}`, ch.chipBlockId);
  }

  const statePosArrayList = `{blockstatemap:[${blockStateMap.join(',')}],endpos:{X:${sx - 1},Y:${sy - 1},Z:${sz - 1}},startpos:{X:0,Y:0,Z:0},statelist:[I;${stateList.join(',')}]}`;

  const requiredItems = {};
  for (const [id, count] of itemCounts.entries()) {
    requiredItems[id] = count;
  }

  return {
    name: `${prefix}_music_${chips.length}nb`.slice(0, 48),
    statePosArrayList,
    requiredItems,
    dims: { sx, sy, sz, volume },
  };
}

export function buildMusicReadme(compiled) {
  const lines = [
    `Note Block Studio — Little Big Redstone Music Box Bundle`,
    `========================================================`,
    `Song            : ${compiled.songName}`,
    `Project prefix  : ${compiled.prefix}`,
    `Length          : ${compiled.durationSec}s (${compiled.durationTicks} ticks @ 20 TPS)`,
    `Note Blocks     : ${compiled.chips.length} pre-tuned Note Blocks (${compiled.totalNoteHits} total note triggers)`,
    `Platform size   : ${compiled.platformW} x 2 x ${compiled.platformD} blocks (leave 1 block of air above y=1!)`,
    ``,
    `HOW TO INSTALL IN MINECRAFT (ATM11 / Little Big Redstone 26.1.2):`,
    `1. Extract all .snbt files into your local Minecraft folder (NO server access needed):`,
    `     <your ATM11 folder>/little_big_redstone/microchips/`,
    `2. Paste the Music Box platform on flat solid ground using Building Gadgets 2`,
    `   (all Note Blocks arrive ALREADY tuned to the exact pitch + instrument block beneath!).`,
    `3. IMPORTANT: Put the Logic Parts directly in your PLAYER INVENTORY (not inside a Logic Array —`,
    `   Floppy Disks only pull items from your regular player inventory!).`,
    `4. Place 1 extra Microchip by hand nearby, put a Lever (auto-loop) or Button (play once) on TOP of it,`,
    `   load "${compiled.controller.programName}" onto your Floppy Disk, and Right-Click it.`,
    `5. Walk down the aisles of your pasted platform and stamp each Microchip with its matching disk:`,
    ``,
  ];

  for (const ch of compiled.chips) {
    const inst = INSTRUMENTS[ch.instrument];
    const partLabel = ch.partIndex ? ` (Part ${ch.partIndex})` : '';
    lines.push(
      `   - ${ch.programName.padEnd(18)} | Strip ${ch.strip + 1} Row ${String(ch.row + 1).padStart(2)} ${ch.side.padEnd(5)} | ${ch.chipColorLabel.padEnd(19)} | ${inst.label.padEnd(16)} ${ch.pitchName.padEnd(4)} (note=${String(ch.noteVal).padStart(2)}) | ${ch.noteCount} hits${partLabel}`
    );
  }

  lines.push(``, `TOTAL PLAYER INVENTORY PARTS FOR STAMPING:`);
  for (const item of compiled.logicItems) {
    lines.push(`   - ${String(item.count).padStart(5)} x ${item.label}`);
  }
  lines.push(``);
  return lines.join('\n');
}
