/**
 * Zero-dependency Standard MIDI File (.mid, SMF Format 0 & 1) parser,
 * General MIDI -> Minecraft Note Block instrument mapper,
 * and 4 built-in public-domain songs ready to play & export.
 */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * Vanilla Minecraft Note Block instruments, exact block-underneath ID,
 * and exact base MIDI note (when note=0, F#).
 */
export const INSTRUMENTS = {
  harp: {
    id: 'harp',
    label: 'Harp / Piano',
    blockId: 'minecraft:dirt',
    blockLabel: 'Dirt',
    baseMidi: 54, // F#3 -> F#5
    percussion: false,
    color: '#e6b147',
  },
  bass: {
    id: 'bass',
    label: 'Bass',
    blockId: 'minecraft:oak_planks',
    blockLabel: 'Oak Planks',
    baseMidi: 30, // F#1 -> F#3
    percussion: false,
    color: '#a8743c',
  },
  guitar: {
    id: 'guitar',
    label: 'Guitar',
    blockId: 'minecraft:white_wool',
    blockLabel: 'White Wool',
    baseMidi: 42, // F#2 -> F#4
    percussion: false,
    color: '#d87a4a',
  },
  bit: {
    id: 'bit',
    label: 'Bit (Chiptune)',
    blockId: 'minecraft:emerald_block',
    blockLabel: 'Block of Emerald',
    baseMidi: 54, // F#3 -> F#5
    percussion: false,
    color: '#46c774',
  },
  pling: {
    id: 'pling',
    label: 'Pling (E-Piano)',
    blockId: 'minecraft:glowstone',
    blockLabel: 'Glowstone',
    baseMidi: 54, // F#3 -> F#5
    percussion: false,
    color: '#f2cc5a',
  },
  flute: {
    id: 'flute',
    label: 'Flute',
    blockId: 'minecraft:clay',
    blockLabel: 'Clay',
    baseMidi: 66, // F#4 -> F#6
    percussion: false,
    color: '#7ab3d9',
  },
  bell: {
    id: 'bell',
    label: 'Bell',
    blockId: 'minecraft:gold_block',
    blockLabel: 'Block of Gold',
    baseMidi: 78, // F#5 -> F#7
    percussion: false,
    color: '#f5d442',
  },
  chime: {
    id: 'chime',
    label: 'Chime',
    blockId: 'minecraft:packed_ice',
    blockLabel: 'Packed Ice',
    baseMidi: 78, // F#5 -> F#7
    percussion: false,
    color: '#8fd7e8',
  },
  iron_xylophone: {
    id: 'iron_xylophone',
    label: 'Iron Xylophone',
    blockId: 'minecraft:iron_block',
    blockLabel: 'Block of Iron',
    baseMidi: 54,
    percussion: false,
    color: '#c9cfd4',
  },
  banjo: {
    id: 'banjo',
    label: 'Banjo',
    blockId: 'minecraft:hay_block',
    blockLabel: 'Hay Bale',
    baseMidi: 54,
    percussion: false,
    color: '#d4a644',
  },
  basedrum: {
    id: 'basedrum',
    label: 'Bass Drum (Kick)',
    blockId: 'minecraft:stone',
    blockLabel: 'Stone',
    baseMidi: 54,
    percussion: true,
    color: '#d94632',
  },
  snare: {
    id: 'snare',
    label: 'Snare Drum',
    blockId: 'minecraft:sand',
    blockLabel: 'Sand',
    baseMidi: 54,
    percussion: true,
    color: '#e8c487',
  },
  hat: {
    id: 'hat',
    label: 'Hi-Hat / Click',
    blockId: 'minecraft:glass',
    blockLabel: 'Glass',
    baseMidi: 54,
    percussion: true,
    color: '#9ec4d1',
  },
};

export const INSTRUMENT_LIST = Object.values(INSTRUMENTS);

export function midiToName(midi) {
  const m = Math.round(midi);
  const oct = Math.floor(m / 12) - 1;
  return `${NOTE_NAMES[((m % 12) + 12) % 12]}${oct}`;
}

export function noteBlockPitchName(instrumentId, noteVal) {
  const inst = INSTRUMENTS[instrumentId] || INSTRUMENTS.harp;
  if (inst.percussion) {
    return inst.label.split(' ')[0];
  }
  return midiToName(inst.baseMidi + noteVal);
}

/**
 * Fold any MIDI note number into the Minecraft Note Block's 0..24 range for a given instrument.
 * Preserves exact pitch class (C, C#, D, ...) by shifting octaves only when out of bounds.
 */
export function midiToNoteBlockIndex(midi, instrumentId) {
  const inst = INSTRUMENTS[instrumentId] || INSTRUMENTS.harp;
  if (inst.percussion) {
    // Classic clean percussion tuning
    if (instrumentId === 'basedrum') return 6;
    if (instrumentId === 'snare') return 12;
    return 18;
  }
  let n = Math.round(midi) - inst.baseMidi;
  while (n < 0) n += 12;
  while (n > 24) n -= 12;
  return Math.max(0, Math.min(24, n));
}

/**
 * Map a General MIDI Program Number (0..127) to the closest Minecraft Note Block instrument.
 */
export function gmProgramToInstrument(program, isDrumChannel = false) {
  if (isDrumChannel) return 'basedrum';
  const p = Number(program) || 0;
  if (p >= 0 && p <= 7) return p >= 4 ? 'pling' : 'harp';         // Piano / E-Piano
  if (p >= 8 && p <= 15) return p <= 10 ? 'bell' : 'chime';       // Chromatic Percussion
  if (p >= 16 && p <= 23) return 'pling';                         // Organ
  if (p >= 24 && p <= 31) return 'guitar';                        // Guitar
  if (p >= 32 && p <= 39) return 'bass';                          // Bass
  if (p >= 40 && p <= 55) return 'harp';                          // Strings / Ensemble
  if (p >= 56 && p <= 79) return 'flute';                         // Brass / Reed / Pipe
  if (p >= 80 && p <= 95) return 'bit';                           // Synth Lead / Pad
  if (p >= 96 && p <= 103) return 'iron_xylophone';               // Synth FX
  if (p >= 104 && p <= 111) return 'banjo';                       // Ethnic
  return 'harp';
}

/**
 * Map a General MIDI Channel 10 drum pitch to Minecraft percussion instrument.
 */
export function gmDrumPitchToInstrument(midiNote) {
  const n = Math.round(midiNote);
  // Kick drums (35, 36) & low toms (41, 43, 45)
  if (n === 35 || n === 36 || n === 41 || n === 43 || n === 45) return 'basedrum';
  // Snare (38, 40), clap (39), rim (37), mid/hi toms (47, 48, 50)
  if (n === 37 || n === 38 || n === 39 || n === 40 || n === 47 || n === 48 || n === 50) return 'snare';
  // Hi-hats, cymbals, shakers, woodblocks
  return 'hat';
}

/* ── Standard MIDI File (.mid) Binary Parser ── */

/**
 * Parse a Standard MIDI File (Format 0 or 1) into normalized tracks and notes in seconds.
 * @param {ArrayBuffer|Uint8Array} input
 * @param {string} [fileName]
 * @returns {{ name: string, bpm: number, durationSec: number, tracks: Array<{ id: number, name: string, instrument: string, isDrum: boolean, enabled: boolean, notes: Array<{ timeSec: number, midi: number, drumInst?: string }> }> }}
 */
export function parseMidi(input, fileName = 'song.mid') {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;

  const readStr = (len) => {
    if (pos + len > bytes.length) throw new Error('Unexpected end of MIDI file');
    let s = '';
    for (let i = 0; i < len; i++) s += String.fromCharCode(bytes[pos++]);
    return s;
  };
  const readU16 = () => {
    if (pos + 2 > bytes.length) throw new Error('Unexpected end of MIDI file');
    const v = view.getUint16(pos, false);
    pos += 2;
    return v;
  };
  const readU32 = () => {
    if (pos + 4 > bytes.length) throw new Error('Unexpected end of MIDI file');
    const v = view.getUint32(pos, false);
    pos += 4;
    return v;
  };
  const readVarLen = (endPos) => {
    let val = 0;
    for (let i = 0; i < 4; i++) {
      if (pos >= endPos) return val;
      const b = bytes[pos++];
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) return val;
    }
    return val;
  };

  if (readStr(4) !== 'MThd') {
    throw new Error('Not a valid Standard MIDI file (missing MThd header)');
  }
  const headerLen = readU32();
  const format = readU16();
  const numTracks = readU16();
  const division = readU16();
  if (headerLen > 6) pos += headerLen - 6;

  if (division & 0x8000) {
    throw new Error('SMPTE timecode MIDI files are not supported (expected PPQ ticks/quarter)');
  }
  const ppq = division || 480;

  const tempoEvents = [{ tick: 0, usPerQuarter: 500000 }]; // default 120 BPM
  const rawTracks = [];

  for (let t = 0; t < numTracks && pos + 8 <= bytes.length; t++) {
    const chunkId = readStr(4);
    const chunkLen = readU32();
    const trackEnd = Math.min(bytes.length, pos + chunkLen);

    if (chunkId !== 'MTrk') {
      pos = trackEnd;
      continue;
    }

    let absTick = 0;
    let runningStatus = 0;
    let trackName = '';
    const channelPrograms = new Map();
    const noteEvents = []; // { tick, channel, midi, program }

    while (pos < trackEnd) {
      const delta = readVarLen(trackEnd);
      absTick += delta;
      if (pos >= trackEnd) break;

      let status = bytes[pos];
      if (status < 0x80) {
        if (!runningStatus) break;
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        // Meta event
        if (pos >= trackEnd) break;
        const metaType = bytes[pos++];
        const len = readVarLen(trackEnd);
        const dataEnd = Math.min(trackEnd, pos + len);
        if (metaType === 0x51 && len === 3 && pos + 3 <= trackEnd) {
          const us = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
          if (us > 0) tempoEvents.push({ tick: absTick, usPerQuarter: us });
        } else if (metaType === 0x03 && len > 0) {
          let name = '';
          for (let i = pos; i < dataEnd; i++) {
            const ch = bytes[i];
            if (ch >= 32 && ch <= 126) name += String.fromCharCode(ch);
          }
          if (name.trim()) trackName = name.trim();
        }
        pos = dataEnd;
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx
        const len = readVarLen(trackEnd);
        pos = Math.min(trackEnd, pos + len);
      } else {
        const type = status & 0xf0;
        const channel = status & 0x0f;
        if (type === 0x90) {
          const midi = bytes[pos++] ?? 0;
          const vel = bytes[pos++] ?? 0;
          if (vel > 0) {
            noteEvents.push({
              tick: absTick,
              channel,
              midi,
              program: channelPrograms.get(channel) ?? 0,
            });
          }
        } else if (type === 0x80 || type === 0xa0 || type === 0xb0 || type === 0xe0) {
          pos += 2;
        } else if (type === 0xc0) {
          const prog = bytes[pos++] ?? 0;
          channelPrograms.set(channel, prog);
        } else if (type === 0xd0) {
          pos += 1;
        } else {
          pos = trackEnd;
        }
      }
    }

    pos = trackEnd;
    if (noteEvents.length > 0) {
      rawTracks.push({ trackName, noteEvents });
    }
  }

  // Sort & deduplicate tempo map
  tempoEvents.sort((a, b) => a.tick - b.tick);
  const tempoMap = [];
  let accSec = 0;
  let lastTick = 0;
  let lastUs = 500000;
  for (const te of tempoEvents) {
    if (te.tick > lastTick) {
      accSec += ((te.tick - lastTick) / ppq) * (lastUs / 1e6);
    }
    if (tempoMap.length > 0 && tempoMap[tempoMap.length - 1].tick === te.tick) {
      tempoMap[tempoMap.length - 1].usPerQuarter = te.usPerQuarter;
    } else {
      tempoMap.push({ tick: te.tick, sec: accSec, usPerQuarter: te.usPerQuarter });
    }
    lastTick = te.tick;
    lastUs = te.usPerQuarter;
  }

  const tickToSec = (tick) => {
    let seg = tempoMap[0];
    for (let i = 1; i < tempoMap.length; i++) {
      if (tempoMap[i].tick <= tick) seg = tempoMap[i];
      else break;
    }
    return seg.sec + ((tick - seg.tick) / ppq) * (seg.usPerQuarter / 1e6);
  };

  // Split Format 0 (or mixed-channel tracks) cleanly by channel/drum so users can toggle bass/drums/lead
  const groupedTracks = [];
  let nextId = 0;

  for (const rt of rawTracks) {
    const byChannel = new Map();
    for (const ev of rt.noteEvents) {
      if (!byChannel.has(ev.channel)) byChannel.set(ev.channel, []);
      byChannel.get(ev.channel).push(ev);
    }

    for (const [channel, evs] of byChannel.entries()) {
      const isDrum = channel === 9;
      if (isDrum) {
        // Split percussion into Kick, Snare, Hi-Hat tracks if present
        const drumGroups = new Map();
        for (const ev of evs) {
          const dInst = gmDrumPitchToInstrument(ev.midi);
          if (!drumGroups.has(dInst)) drumGroups.set(dInst, []);
          drumGroups.get(dInst).push({ timeSec: tickToSec(ev.tick), midi: ev.midi });
        }
        for (const [dInst, notes] of drumGroups.entries()) {
          groupedTracks.push({
            id: nextId++,
            name: INSTRUMENTS[dInst].label,
            instrument: dInst,
            isDrum: true,
            enabled: true,
            notes,
          });
        }
      } else {
        // Choose predominant program for this channel
        const progCounts = new Map();
        for (const ev of evs) progCounts.set(ev.program, (progCounts.get(ev.program) || 0) + 1);
        let bestProg = 0, bestCount = -1;
        for (const [p, c] of progCounts.entries()) {
          if (c > bestCount) { bestCount = c; bestProg = p; }
        }
        let inst = gmProgramToInstrument(bestProg, false);
        // Heuristic: if average pitch is very low (< 48) and instrument is harp, prefer bass!
        const avgMidi = evs.reduce((s, e) => s + e.midi, 0) / evs.length;
        if (inst === 'harp' && avgMidi < 48) inst = 'bass';

        const notes = evs.map((e) => ({ timeSec: tickToSec(e.tick), midi: e.midi }));
        const label = rt.trackName && byChannel.size === 1
          ? rt.trackName
          : `${rt.trackName || INSTRUMENTS[inst].label} (Ch ${channel + 1})`;
        groupedTracks.push({
          id: nextId++,
          name: label,
          instrument: inst,
          isDrum: false,
          enabled: true,
          notes,
        });
      }
    }
  }

  if (groupedTracks.length === 0) {
    throw new Error('No playable note events found in MIDI file');
  }

  // Shift song so first note starts at 0.0s (no dead silence at beginning)
  let minSec = Infinity;
  let maxSec = 0;
  for (const tr of groupedTracks) {
    for (const n of tr.notes) {
      if (n.timeSec < minSec) minSec = n.timeSec;
      if (n.timeSec > maxSec) maxSec = n.timeSec;
    }
  }
  if (minSec > 0 && Number.isFinite(minSec)) {
    for (const tr of groupedTracks) {
      for (const n of tr.notes) n.timeSec -= minSec;
    }
    maxSec -= minSec;
  }

  const bpm = Math.round(60e6 / (tempoMap[0]?.usPerQuarter || 500000));
  return {
    name: fileName.replace(/\.[^.]+$/, ''),
    format,
    bpm,
    durationSec: Math.max(0.5, maxSec),
    tracks: groupedTracks,
  };
}

/* ── Built-in Public-Domain Songs (ready to listen & export immediately!) ── */

function parseNoteName(str) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(str.trim());
  if (!m) throw new Error(`Bad note name: ${str}`);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const oct = Number(m[3]);
  return (oct + 1) * 12 + base + acc;
}

/**
 * Helper to turn compact [beatOffset, noteOrArray] lists into song tracks.
 */
function buildSong({ id, name, bpm, tracks }) {
  const secPerBeat = 60 / bpm;
  let maxSec = 0;
  const outTracks = tracks.map((tr, idx) => {
    const notes = [];
    for (const [beat, pitches] of tr.events) {
      const timeSec = beat * secPerBeat;
      if (timeSec > maxSec) maxSec = timeSec;
      const list = Array.isArray(pitches) ? pitches : [pitches];
      for (const p of list) {
        const midi = typeof p === 'number' ? p : parseNoteName(p);
        notes.push({ timeSec, midi });
      }
    }
    return {
      id: idx,
      name: tr.name,
      instrument: tr.instrument,
      isDrum: !!INSTRUMENTS[tr.instrument]?.percussion,
      enabled: true,
      notes,
    };
  });
  return { id, name, bpm, durationSec: Math.max(1, maxSec + secPerBeat), tracks: outTracks };
}

export const BUILTIN_SONGS = [
  // 1. Korobeiniki (Traditional Russian Folk / Tetris Theme) — upbeat Bit + Bass + Drums
  (() => {
    const mel = [
      // Phrase A (bars 1-4)
      [0, 'E5'], [1, 'B4'], [1.5, 'C5'], [2, 'D5'], [3, 'C5'], [3.5, 'B4'],
      [4, 'A4'], [5, 'A4'], [5.5, 'C5'], [6, 'E5'], [7, 'D5'], [7.5, 'C5'],
      [8, 'B4'], [9.5, 'C5'], [10, 'D5'], [11, 'E5'],
      [12, 'C5'], [13, 'A4'], [14, 'A4'],
      // Phrase B (bars 5-8)
      [16.5, 'D5'], [17.5, 'F5'], [18, 'A5'], [19, 'G5'], [19.5, 'F5'],
      [20, 'E5'], [21.5, 'C5'], [22, 'E5'], [23, 'D5'], [23.5, 'C5'],
      [24, 'B4'], [25, 'B4'], [25.5, 'C5'], [26, 'D5'], [27, 'E5'],
      [28, 'C5'], [29, 'A4'], [30, 'A4'],
    ];
    // Repeat A+B with harmony octave-ish ending for a crisp 32-beat loop
    const bass = [
      [0, 'E2'], [0.5, 'E3'], [1, 'E2'], [1.5, 'E3'], [2, 'E2'], [2.5, 'E3'], [3, 'E2'], [3.5, 'E3'],
      [4, 'A2'], [4.5, 'A3'], [5, 'A2'], [5.5, 'A3'], [6, 'A2'], [6.5, 'A3'], [7, 'A2'], [7.5, 'A3'],
      [8, 'G#2'], [8.5, 'E3'], [9, 'G#2'], [9.5, 'E3'], [10, 'E2'], [10.5, 'E3'], [11, 'G#2'], [11.5, 'B2'],
      [12, 'A2'], [12.5, 'E3'], [13, 'A2'], [13.5, 'E3'], [14, 'A2'], [15, 'B2'], [15.5, 'C3'],
      [16, 'D2'], [16.5, 'D3'], [17, 'D2'], [17.5, 'D3'], [18, 'D2'], [18.5, 'F2'], [19, 'A2'], [19.5, 'F2'],
      [20, 'C2'], [20.5, 'C3'], [21, 'C2'], [21.5, 'C3'], [22, 'C2'], [22.5, 'E2'], [23, 'G2'], [23.5, 'E2'],
      [24, 'B1'], [24.5, 'E2'], [25, 'G#2'], [25.5, 'E2'], [26, 'E2'], [26.5, 'G#2'], [27, 'B2'], [27.5, 'G#2'],
      [28, 'A2'], [28.5, 'E2'], [29, 'A2'], [29.5, 'E2'], [30, 'A2'],
    ];
    const kick = [];
    const snare = [];
    for (let b = 0; b < 32; b += 2) {
      kick.push([b, 36]);
      snare.push([b + 1, 38]);
    }
    return buildSong({
      id: 'korobeiniki',
      name: 'Korobeiniki (Chiptune)',
      bpm: 138,
      tracks: [
        { name: 'Lead (Bit)', instrument: 'bit', events: mel },
        { name: 'Bassline', instrument: 'bass', events: bass },
        { name: 'Kick Drum', instrument: 'basedrum', events: kick },
        { name: 'Snare', instrument: 'snare', events: snare },
      ],
    });
  })(),

  // 2. Für Elise (Beethoven, Public Domain) — Harp + Bass
  (() => {
    const mel = [
      [0, 'E5'], [0.5, 'D#5'], [1, 'E5'], [1.5, 'D#5'], [2, 'E5'], [2.5, 'B4'], [3, 'D5'], [3.5, 'C5'],
      [4, 'A4'], [5.5, 'C4'], [6, 'E4'], [6.5, 'A4'],
      [7, 'B4'], [8.5, 'E4'], [9, 'G#4'], [9.5, 'B4'],
      [10, 'C5'], [11.5, 'E4'], [12, 'E5'], [12.5, 'D#5'],
      [13, 'E5'], [13.5, 'D#5'], [14, 'E5'], [14.5, 'B4'], [15, 'D5'], [15.5, 'C5'],
      [16, 'A4'], [17.5, 'C4'], [18, 'E4'], [18.5, 'A4'],
      [19, 'B4'], [20.5, 'E4'], [21, 'C5'], [21.5, 'B4'],
      [22, 'A4'],
    ];
    const bass = [
      [4, 'A2'], [4.5, 'E3'], [5, 'A3'],
      [7, 'E2'], [7.5, 'E3'], [8, 'G#3'],
      [10, 'A2'], [10.5, 'E3'], [11, 'A3'],
      [16, 'A2'], [16.5, 'E3'], [17, 'A3'],
      [19, 'E2'], [19.5, 'E3'], [20, 'G#3'],
      [22, 'A2'], [22.5, 'E3'], [23, 'A3'],
    ];
    return buildSong({
      id: 'fur_elise',
      name: 'Für Elise',
      bpm: 112,
      tracks: [
        { name: 'Melody (Harp)', instrument: 'harp', events: mel },
        { name: 'Accompaniment (Bass)', instrument: 'bass', events: bass },
      ],
    });
  })(),

  // 3. Ode to Joy (Beethoven, Public Domain) — Harp + Chime + Bass + Percussion
  (() => {
    const mel = [
      [0, 'B4'], [1, 'B4'], [2, 'C5'], [3, 'D5'],
      [4, 'D5'], [5, 'C5'], [6, 'B4'], [7, 'A4'],
      [8, 'G4'], [9, 'G4'], [10, 'A4'], [11, 'B4'],
      [12, 'B4'], [13.5, 'A4'], [14, 'A4'],
      [16, 'B4'], [17, 'B4'], [18, 'C5'], [19, 'D5'],
      [20, 'D5'], [21, 'C5'], [22, 'B4'], [23, 'A4'],
      [24, 'G4'], [25, 'G4'], [26, 'A4'], [27, 'B4'],
      [28, 'A4'], [29.5, 'G4'], [30, 'G4'],
    ];
    const chords = [
      [0, ['G4', 'D4']], [4, ['D4', 'F#4']], [8, ['G4', 'B3']], [12, ['D4', 'F#4']],
      [16, ['G4', 'D4']], [20, ['D4', 'F#4']], [24, ['G4', 'B3']], [28, ['D4', 'F#4']], [30, ['G4', 'B3']],
    ];
    const bass = [
      [0, 'G2'], [2, 'G2'], [4, 'D2'], [6, 'D2'],
      [8, 'G2'], [10, 'G2'], [12, 'D2'], [14, 'D2'],
      [16, 'G2'], [18, 'G2'], [20, 'D2'], [22, 'D2'],
      [24, 'G2'], [26, 'C2'], [28, 'D2'], [30, 'G2'],
    ];
    const hat = [];
    for (let b = 0; b < 32; b += 1) hat.push([b, 42]);
    return buildSong({
      id: 'ode_to_joy',
      name: 'Ode to Joy',
      bpm: 124,
      tracks: [
        { name: 'Melody (Harp)', instrument: 'harp', events: mel },
        { name: 'Harmony (Pling)', instrument: 'pling', events: chords },
        { name: 'Bass', instrument: 'bass', events: bass },
        { name: 'Hi-Hat', instrument: 'hat', events: hat },
      ],
    });
  })(),

  // 4. Canon in D (Pachelbel, Public Domain) — Harp + Chime + Bass
  (() => {
    const mel = [
      [0, 'F#5'], [2, 'E5'], [4, 'D5'], [6, 'C#5'],
      [8, 'B4'], [10, 'A4'], [12, 'B4'], [14, 'C#5'],
      [16, 'D5'], [17, 'F#5'], [18, 'A5'], [19, 'G5'],
      [20, 'F#5'], [21, 'D5'], [22, 'F#5'], [23, 'E5'],
      [24, 'D5'], [25, 'B4'], [26, 'D5'], [27, 'A5'],
      [28, 'G5'], [29, 'B5'], [30, 'A5'], [31, 'G5'],
    ];
    const arp = [
      [0, 'D4'], [1, 'A4'], [2, 'A3'], [3, 'E4'],
      [4, 'B3'], [5, 'F#4'], [6, 'F#3'], [7, 'C#4'],
      [8, 'G3'], [9, 'D4'], [10, 'D3'], [11, 'A3'],
      [12, 'G3'], [13, 'D4'], [14, 'A3'], [15, 'E4'],
      [16, 'D4'], [17, 'A4'], [18, 'A3'], [19, 'E4'],
      [20, 'B3'], [21, 'F#4'], [22, 'F#3'], [23, 'C#4'],
      [24, 'G3'], [25, 'D4'], [26, 'D3'], [27, 'A3'],
      [28, 'G3'], [29, 'D4'], [30, 'A3'], [31, 'E4'],
    ];
    const bass = [
      [0, 'D2'], [2, 'A1'], [4, 'B1'], [6, 'F#1'],
      [8, 'G1'], [10, 'D2'], [12, 'G1'], [14, 'A1'],
      [16, 'D2'], [18, 'A1'], [20, 'B1'], [22, 'F#1'],
      [24, 'G1'], [26, 'D2'], [28, 'G1'], [30, 'A1'],
    ];
    return buildSong({
      id: 'canon_in_d',
      name: 'Canon in D',
      bpm: 108,
      tracks: [
        { name: 'Lead (Chime)', instrument: 'chime', events: mel },
        { name: 'Arpeggio (Harp)', instrument: 'harp', events: arp },
        { name: 'Bass', instrument: 'bass', events: bass },
      ],
    });
  })(),
];
