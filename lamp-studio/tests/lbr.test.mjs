import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { decodeGif, sampleFrames, PRESETS } from '../src/gif.js';
import {
  sanitizePrefix,
  quantizeFrameRgba,
  simplifyPatterns,
  buildClockCircuit,
  buildPatternCircuit,
  validateMicrochipModel,
  compileAnimation,
  buildBg2Json,
  buildBundleReadme,
  componentPixelSize,
  DYE_COLORS,
} from '../src/lbr.js';
import { buildZip } from '../src/zip.js';

/**
 * Simulate a generated pixel Microchip circuit for a single active frame index (0..N-1)
 * using the exact LogicComponent rules from Little Big Redstone 26.1.2.
 */
function simulatePixelCircuit(circuit, activeFrameIndex, prefix) {
  const activeTag = `${sanitizePrefix(prefix)}/f${activeFrameIndex + 1}`;
  const { components, wires } = circuit.model;
  const bySlot = new Map(components.map((e) => [e.slot, e]));

  // Build input wire map per slot
  const inputsBySlot = new Map();
  for (const e of components) inputsBySlot.set(e.slot, []);
  for (const w of wires) {
    inputsBySlot.get(w.input.slot)[w.input.index] = w.output;
  }

  const cache = new Map();
  const evalSlot = (slot) => {
    if (cache.has(slot)) return cache.get(slot);
    const { logic } = bySlot.get(slot);
    let out = 0;
    if (logic.type === 'little_big_redstone:tag') {
      assert.equal(logic.config.input, true);
      out = logic.config.label === activeTag ? 1 : 0;
    } else if (logic.type === 'little_big_redstone:not_gate') {
      const src = inputsBySlot.get(slot)[0];
      out = evalSlot(src.slot) === 0 ? 1 : 0;
    } else if (logic.type === 'little_big_redstone:or_gate') {
      const srcs = inputsBySlot.get(slot);
      assert.equal(srcs.length, logic.config.input_count);
      out = srcs.some((s) => evalSlot(s.slot) > 0) ? 1 : 0;
    } else if (logic.type === 'little_big_redstone:nor_gate') {
      const srcs = inputsBySlot.get(slot);
      assert.equal(srcs.length, logic.config.input_count);
      out = srcs.every((s) => evalSlot(s.slot) === 0) ? 1 : 0;
    } else if (logic.type === 'little_big_redstone:io') {
      const src = inputsBySlot.get(slot)[0];
      out = evalSlot(src.slot) > 0 ? logic.config.signal_strength : 0;
    } else {
      throw new Error(`Unexpected component in pixel circuit: ${logic.type}`);
    }
    cache.set(slot, out);
    return out;
  };

  const ioEntry = components.find((e) => e.logic.type === 'little_big_redstone:io');
  assert.ok(ioEntry, 'Pixel circuit must have an I/O Port');
  return evalSlot(ioEntry.slot) > 0 ? 1 : 0;
}

test('Clock circuits validate across all frame counts 2..10 and wire Sequencer to Selector increment (port 1)', () => {
  for (let n = 2; n <= 10; n++) {
    const clock = buildClockCircuit({ frameCount: n, ticksPerFrame: 6, prefix: 'My-Test!Anim' });
    assert.match(clock.programName, /^[a-zA-Z0-9_]{1,32}$/);
    const check = validateMicrochipModel(clock.model);
    assert.equal(check.valid, true, `Clock for ${n} frames invalid: ${check.errors.join(', ')}`);

    for (const entry of clock.model.components) {
      const sz = componentPixelSize(entry.logic);
      assert.ok(Number.isFinite(sz.w) && Number.isFinite(sz.h), 'w/h must be finite');
      assert.ok(Number.isFinite(sz.inPorts) && Number.isFinite(sz.outPorts), `ports must be finite for ${entry.logic.type}`);
    }

    // Sequencer -> Selector port 1 (INCREMENT)
    const seqToSel = clock.model.wires.find((w) => w.output.slot === 1 && w.input.slot === 2);
    assert.ok(seqToSel, 'Sequencer must connect to Selector');
    assert.equal(seqToSel.input.index, 1, 'Must wire to Selector input 1 (INCREMENT), not 0 (DECREMENT)');

    // Check SNBT types: Long delay (6L), booleans (1b / 0b), valid tag labels
    assert.match(clock.snbt, /delay:6L/);
    assert.match(clock.snbt, /auto_reset:1b/);
    assert.match(clock.snbt, /pass_signal:0b/);
    assert.match(clock.snbt, /global:1b/);
    assert.equal(clock.tagLabels.length, n);
    for (const lbl of clock.tagLabels) {
      assert.match(lbl, /^[a-zA-Z0-9_/]{1,24}$/);
    }
  }
});

test('Pattern circuits reproduce exact truth table for every bitmask on 6-frame animation', () => {
  const frameCount = 6;
  const fullMask = (1 << frameCount) - 1;
  const seenGates = new Set();

  for (let mask = 1; mask < fullMask; mask++) {
    const circuit = buildPatternCircuit({
      mask,
      frameCount,
      prefix: 'truth',
      facing: 'north',
      diskIndex: mask - 1,
    });
    seenGates.add(circuit.gateType);

    const check = validateMicrochipModel(circuit.model);
    assert.equal(check.valid, true, `Mask ${mask} invalid: ${check.errors.join(', ')}`);
    assert.match(circuit.programName, /^[a-zA-Z0-9_]{1,32}$/);
    assert.match(circuit.snbt, /direction:"north"/);
    assert.match(circuit.snbt, /power_type:"weak"/);
    assert.match(circuit.snbt, /global:1b/);

    // Verify NOT gate has no config block (matches NOTGate.CODEC)
    if (circuit.gateType === 'not') {
      assert.match(circuit.snbt, /type:"little_big_redstone:not_gate"\}/);
    }

    for (let f = 0; f < frameCount; f++) {
      const expected = (mask >> f) & 1;
      const actual = simulatePixelCircuit(circuit, f, 'truth');
      assert.equal(actual, expected, `Truth mismatch for mask ${mask.toString(2)} frame ${f}`);
    }
  }

  assert.deepEqual(seenGates, new Set(['direct', 'not', 'or', 'nor']));
});

test('Pattern circuits work cleanly for worst-case 10-frame alternating masks (<= 5 tags)', () => {
  const masks = [0b0101010101, 0b1010101010, 0b1111111110, 0b0000000001, 0b1111100000];
  for (const mask of masks) {
    const circuit = buildPatternCircuit({
      mask,
      frameCount: 10,
      prefix: 'ten',
      facing: 'up',
      diskIndex: 0,
    });
    assert.equal(validateMicrochipModel(circuit.model).valid, true);
    assert.ok(circuit.activeFrames.length <= 5, 'Should never need more than 5 tags for 10 frames');
    for (let f = 0; f < 10; f++) {
      assert.equal(simulatePixelCircuit(circuit, f, 'ten'), (mask >> f) & 1);
    }
  }
});

test('All built-in presets compile cleanly and produce valid BG2 JSON for all 5 wall facings', () => {
  for (const preset of PRESETS) {
    const frames = preset.build();
    assert.equal(frames.length, preset.frameCount);

    for (const facing of ['south', 'north', 'east', 'west', 'up']) {
      const compiled = compileAnimation({
        frames,
        width: preset.width,
        height: preset.height,
        ticksPerFrame: preset.ticksPerFrame,
        prefix: preset.id,
        facing,
        colorCodeMicrochips: true,
      });

      assert.ok(compiled.animatedCount > 0, `Preset ${preset.id} should have animated pixels`);
      assert.ok(compiled.disks.length > 0);
      assert.equal(
        compiled.staticOffCount + compiled.staticOnCount + compiled.animatedCount,
        preset.width * preset.height
      );

      const bg2 = buildBg2Json(compiled);
      assert.equal(bg2.dims.volume, preset.width * preset.height * 2);

      // Parse statelist & blockstatemap and verify requiredItems exact counts
      const bsmMatch = bg2.statePosArrayList.match(/blockstatemap:\[(.*?)\],endpos:/);
      assert.ok(bsmMatch);
      const blockIds = Array.from(bsmMatch[1].matchAll(/\{Name:"([^"]+)"\}/g), (m) => m[1]);

      const slMatch = bg2.statePosArrayList.match(/statelist:\[I;([0-9,]+)\]/);
      assert.ok(slMatch);
      const stateList = slMatch[1].split(',').map(Number);
      assert.equal(stateList.length, bg2.dims.volume);

      const recounted = {};
      for (const sIdx of stateList) {
        const id = blockIds[sIdx];
        assert.ok(id, `Invalid block state index ${sIdx}`);
        if (id !== 'minecraft:air') {
          recounted[id] = (recounted[id] || 0) + 1;
        }
      }
      assert.deepEqual(recounted, bg2.requiredItems);
      assert.equal(recounted['minecraft:redstone_lamp'], preset.width * preset.height);
    }
  }
});

test('BG2 facing geometry puts lamps on front face and backing microchips directly behind them', () => {
  // 2x1 wall: col 0 = static ON (redstone_block), col 1 = blinking (microchip)
  const frames = [
    Uint8Array.from([1, 1]),
    Uint8Array.from([1, 0]),
  ];
  const compiled = compileAnimation({
    frames,
    width: 2,
    height: 1,
    ticksPerFrame: 4,
    prefix: 'geo',
    facing: 'south',
    colorCodeMicrochips: true,
  });
  const bg2 = buildBg2Json(compiled);
  // South facing: sx=2, sy=1, sz=2. Z=0 backing, Z=1 lamps. col 0 -> x=0, col 1 -> x=1.
  const bsm = Array.from(bg2.statePosArrayList.matchAll(/\{Name:"([^"]+)"\}/g), (m) => m[1]);
  const sl = bg2.statePosArrayList.match(/statelist:\[I;([0-9,]+)\]/)[1].split(',').map(Number);
  const at = (x, y, z) => bsm[sl[(z * 1 + y) * 2 + x]];

  assert.equal(at(0, 0, 1), 'minecraft:redstone_lamp');
  assert.equal(at(1, 0, 1), 'minecraft:redstone_lamp');
  assert.equal(at(0, 0, 0), 'minecraft:redstone_block');
  assert.equal(at(1, 0, 0), `little_big_redstone:${DYE_COLORS[0].id}_microchip`);
});

test('simplifyPatterns strictly caps unique animated disks to maxDisks', () => {
  // Build a 10x4 grid where all 40 pixels have distinct 6-frame patterns (masks 1..40)
  const w = 10, h = 4, n = 6;
  const frames = Array.from({ length: n }, () => new Uint8Array(w * h));
  for (let i = 0; i < w * h; i++) {
    const mask = i + 1;
    for (let f = 0; f < n; f++) frames[f][i] = (mask >> f) & 1;
  }

  const simplified = simplifyPatterns(frames, w, h, 8);
  const compiled = compileAnimation({ frames: simplified, width: w, height: h, prefix: 'cap' });
  assert.ok(compiled.disks.length <= 8, `Expected <= 8 disks, got ${compiled.disks.length}`);
});

test('quantizeFrameRgba handles threshold, Bayer, Floyd-Steinberg, and invert', () => {
  // 4x4 gradient image: left dark (20), right bright (230)
  const data = new Uint8ClampedArray(4 * 4 * 4);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const v = x < 2 ? 20 : 230;
      const p = (y * 4 + x) * 4;
      data[p] = v; data[p + 1] = v; data[p + 2] = v; data[p + 3] = 255;
    }
  }
  const src = { width: 4, height: 4, data };
  const thr = quantizeFrameRgba(src, 4, 4, { dither: 'threshold', threshold: 128 });
  assert.deepEqual(Array.from(thr.subarray(0, 4)), [0, 0, 1, 1]);

  const inv = quantizeFrameRgba(src, 4, 4, { dither: 'threshold', threshold: 128, invert: true });
  assert.deepEqual(Array.from(inv.subarray(0, 4)), [1, 1, 0, 0]);

  const bayer = quantizeFrameRgba(src, 4, 4, { dither: 'bayer', threshold: 128 });
  const floyd = quantizeFrameRgba(src, 4, 4, { dither: 'floyd', threshold: 128 });
  assert.equal(bayer.length, 16);
  assert.equal(floyd.length, 16);
});

test('decodeGif decodes a real 2-frame animated GIF89a with transparency and delays', () => {
  // Minimal valid 2x1 2-frame GIF89a:
  // Frame 0: [black(0), white(1)], delay 100ms (10 cs)
  // Frame 1: [white(1), black(0)], delay 200ms (20 cs)
  const gif = Uint8Array.from([
    // Header "GIF89a"
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
    // Logical Screen Descriptor: 2x1, GCT flag=1, size=2 colors (0x80)
    0x02, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
    // Global Color Table: 0=black, 1=white
    0x00, 0x00, 0x00, 0xff, 0xff, 0xff,
    // GCE Frame 0: delay=10 (100ms)
    0x21, 0xf9, 0x04, 0x00, 0x0a, 0x00, 0x00, 0x00,
    // Image Descriptor 0: (0,0) 2x1
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01, 0x00, 0x00,
    // LZW minCodeSize=2; codes: Clear(4), 0, 1, EOI(5)
    // 3-bit LSB packed: 100(4), 000(0), 001(1), 101(5) -> bits: 100 | 000<<3 | 001<<6 | 101<<9 = 0x0a44 -> [0x44, 0x0a]
    0x02, 0x02, 0x44, 0x0a, 0x00,
    // GCE Frame 1: delay=20 (200ms)
    0x21, 0xf9, 0x04, 0x00, 0x14, 0x00, 0x00, 0x00,
    // Image Descriptor 1: (0,0) 2x1
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01, 0x00, 0x00,
    // LZW codes: Clear(4), 1, 0, EOI(5) -> 100 | 001<<3 | 000<<6 | 101<<9 = 0x0a0c -> [0x0c, 0x0a]
    0x02, 0x02, 0x0c, 0x0a, 0x00,
    // Trailer
    0x3b,
  ]);

  const decoded = decodeGif(gif);
  assert.equal(decoded.width, 2);
  assert.equal(decoded.height, 1);
  assert.equal(decoded.frames.length, 2);
  assert.equal(decoded.frames[0].delayMs, 100);
  assert.equal(decoded.frames[1].delayMs, 200);
  // Frame 0: px0 black, px1 white
  assert.equal(decoded.frames[0].data[0], 0);
  assert.equal(decoded.frames[0].data[4], 255);
  // Frame 1: px0 white, px1 black
  assert.equal(decoded.frames[1].data[0], 255);
  assert.equal(decoded.frames[1].data[4], 0);

  const sampled = sampleFrames(decoded.frames, 4);
  assert.equal(sampled.length, 4);
});

test('buildZip produces a valid ZIP archive verified by Python zipfile.testzip()', () => {
  const preset = PRESETS[0];
  const compiled = compileAnimation({
    frames: preset.build(),
    width: preset.width,
    height: preset.height,
    ticksPerFrame: preset.ticksPerFrame,
    prefix: 'zipcheck',
    facing: 'south',
  });

  const entries = [
    { name: `${compiled.clock.programName}.snbt`, content: compiled.clock.snbt },
    ...compiled.disks.map((d) => ({ name: `${d.programName}.snbt`, content: d.snbt })),
    { name: 'INSTALL_README.txt', content: buildBundleReadme(compiled) },
  ];
  const zipBytes = buildZip(entries);

  const tmpZip = path.join(os.tmpdir(), `lamp-studio-test-${Date.now()}.zip`);
  try {
    fs.writeFileSync(tmpZip, zipBytes);
    const pyOut = execFileSync(
      'python3',
      [
        '-c',
        `import zipfile, json, sys
with zipfile.ZipFile(sys.argv[1], 'r') as zf:
    bad = zf.testzip()
    assert bad is None, f"Corrupt entry: {bad}"
    print(json.dumps({name: zf.read(name).decode('utf-8') for name in zf.namelist()}))`,
        tmpZip,
      ],
      { encoding: 'utf-8' }
    );
    const extracted = JSON.parse(pyOut);
    assert.equal(Object.keys(extracted).length, entries.length);
    assert.equal(extracted[`${compiled.clock.programName}.snbt`], compiled.clock.snbt);
    assert.match(extracted['INSTALL_README.txt'], /little_big_redstone\/microchips/);
  } finally {
    fs.rmSync(tmpZip, { force: true });
  }
});
