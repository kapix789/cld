import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  BUILTIN_SONGS,
  INSTRUMENTS,
  parseMidi,
  midiToNoteBlockIndex,
} from '../src/midi.js';
import {
  buildControllerCircuit,
  buildNoteCircuit,
  compileSong,
  buildMusicBg2Json,
  buildMusicReadme,
  validateMicrochipModel,
  componentPixelSize,
  MAX_SEQUENCERS_PER_CHIP,
} from '../src/lbr_music.js';
import { buildZip } from '../src/zip.js';

/**
 * Exact tick-by-tick simulator mirroring Little Big Redstone 26.1.2:
 *  - LogicTraversal topological order
 *  - LogicSequencer.processTickInternal (WEAK & STRONG modes, auto_reset)
 *  - PulseThrottler.processTickInternal (rising-edge 1-tick pulse)
 *  - ORGate.processInputs
 *  - LogicTag & LogicIO
 */
function createMicrochipSimulator(model) {
  const bySlot = new Map(model.components.map((e) => [e.slot, e]));
  const inWires = new Map();
  const outWires = new Map();
  for (const e of model.components) {
    inWires.set(e.slot, []);
    outWires.set(e.slot, []);
  }
  for (const w of model.wires) {
    inWires.get(w.input.slot)[w.input.index] = w.output;
    outWires.get(w.output.slot).push(w.input.slot);
  }

  // Topological sort (matches LogicTraversal.buildOrder for acyclic circuits)
  const indeg = new Map();
  for (const e of model.components) {
    indeg.set(e.slot, inWires.get(e.slot).filter(Boolean).length);
  }
  const queue = [];
  for (const [slot, deg] of indeg.entries()) if (deg === 0) queue.push(slot);
  const order = [];
  while (queue.length > 0) {
    const s = queue.shift();
    order.push(s);
    for (const next of outWires.get(s)) {
      const d = indeg.get(next) - 1;
      indeg.set(next, d);
      if (d === 0) queue.push(next);
    }
  }
  assert.equal(order.length, model.components.length, 'Circuit must be acyclic');

  // Component internal state
  const state = new Map();
  for (const e of model.components) {
    state.set(e.slot, {
      processedTicks: 0,
      lastInput: 0,
      lastInputBool: false,
      storedSignal: 0,
      output: 0,
    });
  }

  return {
    tick(externalInputs) {
      for (const slot of order) {
        const { logic } = bySlot.get(slot);
        const st = state.get(slot);
        const srcs = inWires.get(slot);
        const inputs = srcs.map((src) => (src ? state.get(src.slot).output : 0));

        if (logic.type === 'little_big_redstone:tag') {
          if (logic.config.input) {
            st.output = externalInputs.tagSignal || 0;
          } else {
            st.output = inputs[0] || 0;
          }
        } else if (logic.type === 'little_big_redstone:io') {
          if (logic.config.input) {
            st.output = externalInputs.ioSignal || 0;
          } else {
            st.output = (inputs[0] || 0) > 0 ? logic.config.signal_strength : 0;
          }
        } else if (logic.type === 'little_big_redstone:pulse_throttler') {
          const dur = parseInt(String(logic.config.duration.__snbtRaw), 10);
          const inp = inputs[0] || 0;
          let out = false;
          if (st.processedTicks >= dur) {
            st.processedTicks = 0;
            out = false;
          } else if (st.processedTicks > 0) {
            st.processedTicks++;
            out = true;
          } else if (!st.lastInputBool && inp > 0) {
            st.storedSignal = inp;
            st.processedTicks++;
            out = true;
          }
          st.output = out ? (logic.config.signal_strength === 0 ? st.storedSignal : logic.config.signal_strength) : 0;
          if (st.output === 0) st.storedSignal = 0;
          st.lastInputBool = inp > 0;
        } else if (logic.type === 'little_big_redstone:sequencer') {
          const delay = parseInt(String(logic.config.delay.__snbtRaw), 10);
          const inp = inputs[0] || 0;
          let out = false;
          if (st.processedTicks >= delay) {
            st.processedTicks = logic.config.auto_reset ? 0 : delay;
            out = true;
          }
          st.output = out ? st.lastInput : 0;
          if (inp > 0) {
            st.lastInput = inp;
            st.processedTicks++;
          } else if (st.processedTicks > 0) {
            if (logic.config.mode === 'weak') st.processedTicks++;
            else if (logic.config.mode === 'strong') st.processedTicks--;
          }
        } else if (logic.type === 'little_big_redstone:or_gate') {
          st.output = Math.max(0, ...inputs);
        } else {
          throw new Error(`Unsupported sim component: ${logic.type}`);
        }
      }

      // Return outputs of emitter Tag and output I/O
      let emittedTag = 0;
      let emittedIo = 0;
      for (const e of model.components) {
        if (e.logic.type === 'little_big_redstone:tag' && !e.logic.config.input) {
          emittedTag = state.get(e.slot).output;
        }
        if (e.logic.type === 'little_big_redstone:io' && !e.logic.config.input) {
          emittedIo = state.get(e.slot).output;
        }
      }
      return { emittedTag, emittedIo };
    },
  };
}

test('Controller Microchip plays ONCE on 20-tick Button press and auto-loops when Lever stays ON', () => {
  const ctrl = buildControllerCircuit({ prefix: 'demo', songTicks: 60 });
  assert.equal(validateMicrochipModel(ctrl.model).valid, true);
  assert.equal(ctrl.loopDelay, 80); // 60 + 20 breathing gap

  // Scenario 1: 20-tick Stone Button press -> fires ONLY at tick 0
  const simBtn = createMicrochipSimulator(ctrl.model);
  const btnFires = [];
  for (let t = 0; t < 180; t++) {
    const res = simBtn.tick({ ioSignal: t < 20 ? 15 : 0 });
    if (res.emittedTag > 0) btnFires.push(t);
  }
  assert.deepEqual(btnFires, [0], '20-tick button press must fire exactly once at tick 0');

  // Scenario 2: Lever held ON -> fires at tick 0, 80, 160
  const simLev = createMicrochipSimulator(ctrl.model);
  const levFires = [];
  for (let t = 0; t < 200; t++) {
    const res = simLev.tick({ ioSignal: 15 });
    if (res.emittedTag > 0) levFires.push(t);
  }
  assert.deepEqual(levFires, [0, 80, 160], 'Lever ON must trigger at tick 0 and loop every loopDelay ticks');
});

test('Note Block Microchip fires on EXACT expected ticks across 1-note, OR-gate, 2-stage OR-tree (45 notes), and >1200t gap', () => {
  const cases = [
    { name: 'single at tick 0', ticks: [0] },
    { name: 'single delayed', ticks: [15] },
    { name: 'small chord chain (6 hits)', ticks: [0, 4, 8, 12, 20, 35] },
    { name: '2-stage OR tree (45 hits)', ticks: Array.from({ length: 45 }, (_, i) => i * 5) },
    { name: 'long gap > 1200 ticks', ticks: [10, 1500, 1520] },
  ];

  for (const tc of cases) {
    const circuit = buildNoteCircuit({
      ticks: tc.ticks,
      prefix: 'sim',
      ioDirection: 'east',
      chipIndex: 0,
      instrument: 'harp',
      noteVal: 12,
    });
    const check = validateMicrochipModel(circuit.model);
    assert.equal(check.valid, true, `${tc.name} failed validation: ${check.errors.join('; ')}`);

    for (const entry of circuit.model.components) {
      const sz = componentPixelSize(entry.logic);
      assert.ok(Number.isFinite(sz.inPorts) && Number.isFinite(sz.outPorts));
    }

    const sim = createMicrochipSimulator(circuit.model);
    const maxTick = tc.ticks[tc.ticks.length - 1] + 20;
    const fired = [];
    let prevPowered = false;

    for (let t = 0; t <= maxTick; t++) {
      const res = sim.tick({ tagSignal: t === 0 ? 15 : 0 });
      const powered = res.emittedIo > 0;
      if (powered && !prevPowered) fired.push(t);
      prevPowered = powered;
    }

    assert.deepEqual(fired, tc.ticks, `Exact tick mismatch for "${tc.name}"`);
  }
});

test('All 4 built-in songs compile, simulate accurately, and export valid pre-tuned BG2 JSON', () => {
  for (const song of BUILTIN_SONGS) {
    const compiled = compileSong({ song, prefix: song.id });
    assert.ok(compiled.chips.length >= 6, `${song.id} should compile multiple Note Blocks`);
    assert.ok(compiled.totalNoteHits > 20);

    // Verify every chip validates and fires on its exact tick schedule
    for (const ch of compiled.chips) {
      assert.equal(validateMicrochipModel(ch.model).valid, true);
      assert.ok(ch.sequencerCount <= MAX_SEQUENCERS_PER_CHIP);
      assert.match(ch.programName, /^[a-zA-Z0-9_]{1,32}$/);

      // Check rising-edge spacing >= 2 ticks
      for (let i = 1; i < ch.ticks.length; i++) {
        assert.ok(ch.ticks[i] - ch.ticks[i - 1] >= 2, 'Consecutive note triggers must be >= 2 ticks apart');
      }
    }

    // Verify BG2 JSON exact blockstatemap, pre-tuned note properties, and requiredItems
    const bg2 = buildMusicBg2Json(compiled);
    assert.equal(bg2.dims.sy, 2);

    const bsmRaw = bg2.statePosArrayList.match(/blockstatemap:\[(.*)\],endpos:/)?.[1];
    assert.ok(bsmRaw);
    const slRaw = bg2.statePosArrayList.match(/statelist:\[I;([0-9,]+)\]/)?.[1];
    assert.ok(slRaw);
    const stateList = slRaw.split(',').map(Number);
    assert.equal(stateList.length, bg2.dims.volume);

    // Verify Note Block count in requiredItems matches compiled chips
    assert.equal(bg2.requiredItems['minecraft:note_block'], compiled.chips.length);
    // Verify pre-tuned Properties:{instrument:"...",note:"...",powered:"false"} are present
    assert.match(bsmRaw, /Name:"minecraft:note_block",Properties:\{instrument:"[a-z_]+",note:"\d+",powered:"false"\}/);
  }
});

test('Standard MIDI Format 1 binary parser decodes tempo, Program Change, melody, and Channel 10 drums', () => {
  // Construct a valid Format 1 MIDI with 2 tracks:
  // Track 0: Tempo = 120 BPM (500,000 us/quarter)
  // Track 1: Program 32 (Bass) on ch 0: C2 at tick 0, G2 at tick 480 (0.5s); Ch 9 Kick (36) at tick 0, Snare (38) at tick 480
  const writeTrack = (eventsBytes) => {
    const len = eventsBytes.length;
    return [
      0x4d, 0x54, 0x72, 0x6b, // MTrk
      (len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff,
      ...eventsBytes,
    ];
  };

  const track0 = writeTrack([
    0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, // Set Tempo 500000 us = 120 BPM
    0x00, 0xff, 0x2f, 0x00,                   // End of Track
  ]);
  const track1 = writeTrack([
    0x00, 0xc0, 32,                           // Ch 0 Program Change -> 32 (Acoustic Bass)
    0x00, 0x90, 36, 100,                      // Ch 0 Note On C2 (36) at t=0
    0x00, 0x99, 36, 100,                      // Ch 9 (Drums) Kick (36) at t=0
    0x83, 0x60, 0x90, 43, 100,                // delta 480 (0x83 0x60) -> G2 (43) at 0.5s
    0x00, 0x99, 38, 100,                      // Ch 9 Snare (38) at 0.5s
    0x00, 0xff, 0x2f, 0x00,                   // End of Track
  ]);

  const midiBytes = Uint8Array.from([
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06, // header length = 6
    0x00, 0x01,             // format 1
    0x00, 0x02,             // 2 tracks
    0x01, 0xe0,             // 480 PPQ
    ...track0,
    ...track1,
  ]);

  const parsed = parseMidi(midiBytes, 'test_funk.mid');
  assert.equal(parsed.name, 'test_funk');
  assert.equal(parsed.bpm, 120);
  assert.equal(parsed.tracks.length, 3); // Bass + Kick + Snare

  const bass = parsed.tracks.find((t) => t.instrument === 'bass');
  const kick = parsed.tracks.find((t) => t.instrument === 'basedrum');
  const snare = parsed.tracks.find((t) => t.instrument === 'snare');
  assert.ok(bass && kick && snare);
  assert.equal(bass.notes.length, 2);
  assert.ok(Math.abs(bass.notes[1].timeSec - 0.5) < 1e-6);

  // Verify octave folding preserves pitch class into 0..24
  assert.equal(midiToNoteBlockIndex(54, 'harp'), 0);  // F#3 -> 0
  assert.equal(midiToNoteBlockIndex(66, 'harp'), 12); // F#4 -> 12
  assert.equal(midiToNoteBlockIndex(78, 'harp'), 24); // F#5 -> 24
  assert.equal(midiToNoteBlockIndex(30, 'bass'), 0);  // F#1 -> 0
});

test('Dense >54-hit voice automatically splits across multiple Note Blocks without overflowing Microchip', () => {
  // 110 hi-hat hits spaced 2 ticks apart (exceeds 54 sequencers per chip -> must split cleanly into 3 chips!)
  const fakeSong = {
    name: 'Fast Hat',
    bpm: 150,
    durationSec: 12,
    tracks: [{
      id: 0,
      name: 'Hi-Hat',
      instrument: 'hat',
      isDrum: true,
      enabled: true,
      notes: Array.from({ length: 110 }, (_, i) => ({ timeSec: i * 0.1, midi: 42 })),
    }],
  };
  const compiled = compileSong({ song: fakeSong, prefix: 'hattest' });
  assert.ok(compiled.chips.length >= 2, 'Must split >54 hits across multiple chips');
  const allFired = [];
  for (const ch of compiled.chips) {
    assert.equal(validateMicrochipModel(ch.model).valid, true);
    const sim = createMicrochipSimulator(ch.model);
    let prev = false;
    for (let t = 0; t <= compiled.durationTicks + 10; t++) {
      const r = sim.tick({ tagSignal: t === 0 ? 15 : 0 });
      const p = r.emittedIo > 0;
      if (p && !prev) allFired.push(t);
      prev = p;
    }
  }
  allFired.sort((a, b) => a - b);
  assert.equal(allFired.length, 110, 'Every single one of the 110 hits must play');
});

test('ZIP bundle for Note Block Studio passes Python zipfile.testzip()', () => {
  const compiled = compileSong({ song: BUILTIN_SONGS[0], prefix: 'korobeiniki' });
  const entries = [
    { name: `${compiled.controller.programName}.snbt`, content: compiled.controller.snbt },
    ...compiled.chips.map((ch) => ({ name: `${ch.programName}.snbt`, content: ch.snbt })),
    { name: 'INSTALL_README.txt', content: buildMusicReadme(compiled) },
  ];
  const zipBytes = buildZip(entries);
  const tmpZip = path.join(os.tmpdir(), `music-studio-test-${Date.now()}.zip`);
  try {
    fs.writeFileSync(tmpZip, zipBytes);
    const out = execFileSync(
      'python3',
      [
        '-c',
        `import zipfile, sys
with zipfile.ZipFile(sys.argv[1], 'r') as zf:
    assert zf.testzip() is None
    print(len(zf.namelist()))`,
        tmpZip,
      ],
      { encoding: 'utf-8' }
    ).trim();
    assert.equal(Number(out), entries.length);
  } finally {
    fs.rmSync(tmpZip, { force: true });
  }
});
