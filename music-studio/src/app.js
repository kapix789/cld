import {
  BUILTIN_SONGS,
  INSTRUMENTS,
  INSTRUMENT_LIST,
  parseMidi,
  noteBlockPitchName,
} from './midi.js';
import {
  BOARD_WIDTH,
  BOARD_HEIGHT,
  sanitizePrefix,
  compileSong,
  buildMusicBg2Json,
  buildMusicReadme,
  componentPixelSize,
} from './lbr_music.js';
import { NoteBlockPlayer } from './synth.js';
import { buildZip } from './zip.js';

const $ = (id) => document.getElementById(id);

const player = new NoteBlockPlayer();

const state = {
  song: null,
  sourceMode: 'builtin', // 'builtin' | 'midi'
  prefix: 'korobeiniki',
  speed: 1.0,
  transpose: 0,
  startSec: 0,
  maxDurationSec: 60,
  colorCodeMicrochips: true,

  compiled: null,
  activeTab: 'player',
  playheadSec: 0,
  highlightChip: -1,
  selectedProgram: 'ctrl', // 'ctrl' | chipIndex
  toastTimer: null,
};

/* ── Helpers ── */

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(okMsg);
  }
}

function cloneSong(song) {
  return {
    ...song,
    tracks: song.tracks.map((tr) => ({
      ...tr,
      notes: tr.notes.map((n) => ({ ...n })),
    })),
  };
}

/* ── Load & Compile ── */

function loadBuiltinSong(songId) {
  const src = BUILTIN_SONGS.find((s) => s.id === songId) || BUILTIN_SONGS[0];
  player.stop(false);
  state.song = cloneSong(src);
  state.sourceMode = 'builtin';
  state.prefix = sanitizePrefix(src.id);
  state.speed = 1.0;
  state.transpose = 0;
  state.startSec = 0;
  state.maxDurationSec = Math.max(20, Math.ceil(src.durationSec));
  state.playheadSec = 0;
  state.highlightChip = -1;
  state.selectedProgram = 'ctrl';

  syncControls();
  renderTrackList();
  rebuildAndRender();
}

async function handleMidiFile(file) {
  if (!file) return;
  try {
    const buf = await file.arrayBuffer();
    const parsed = parseMidi(buf, file.name);
    player.stop(false);
    state.song = parsed;
    state.sourceMode = 'midi';
    state.prefix = sanitizePrefix(parsed.name);
    state.speed = 1.0;
    state.transpose = 0;
    state.startSec = 0;
    state.maxDurationSec = Math.min(60, Math.max(12, Math.ceil(parsed.durationSec)));
    state.playheadSec = 0;
    state.highlightChip = -1;
    state.selectedProgram = 'ctrl';

    syncControls();
    renderTrackList();
    rebuildAndRender();
    showToast(`Loaded MIDI "${parsed.name}" (${parsed.tracks.length} tracks, ${parsed.durationSec.toFixed(1)}s)`);
  } catch (err) {
    showToast(`Could not parse MIDI: ${err.message}`);
  }
}

function rebuildAndRender() {
  if (!state.song) return;
  state.compiled = compileSong({
    song: state.song,
    prefix: state.prefix,
    speed: state.speed,
    transpose: state.transpose,
    startSec: state.startSec,
    maxDurationSec: state.maxDurationSec,
    colorCodeMicrochips: state.colorCodeMicrochips,
  });

  if (typeof state.selectedProgram === 'number' && state.selectedProgram >= state.compiled.chips.length) {
    state.selectedProgram = 'ctrl';
  }
  if (state.highlightChip >= state.compiled.chips.length) {
    state.highlightChip = -1;
  }

  player.load(state.compiled.playEvents, Math.max(0.5, state.compiled.durationSec));
  $('playBtn').textContent = player.playing ? '❚❚ Pause' : '▶ Play Preview';

  renderStats();
  renderPianoRoll();
  renderPlatformMap();
  renderDiskList();
  renderCircuitDetail();
  renderMaterials();
}

/* ── Controls & Track List ── */

function syncControls() {
  $('speedInput').value = String(state.speed);
  $('speedVal').textContent = `${state.speed.toFixed(2)}×`;
  $('transposeInput').value = String(state.transpose);
  $('transposeVal').textContent = state.transpose > 0 ? `+${state.transpose}` : String(state.transpose);
  $('startSecInput').value = String(state.startSec);
  $('maxDurInput').value = String(state.maxDurationSec);
  $('prefixInput').value = state.prefix;
  $('colorCodeInput').checked = state.colorCodeMicrochips;
  $('songBadge').textContent = state.sourceMode === 'midi' ? 'MIDI' : 'Built-in';
  $('songMeta').textContent = `${state.song.name} · ${state.song.bpm} BPM · ${state.song.durationSec.toFixed(1)}s full length`;

  $('songButtons').querySelectorAll('.chip').forEach((btn) => {
    btn.classList.toggle('active', state.sourceMode === 'builtin' && btn.dataset.id === state.song.id);
  });
}

function renderTrackList() {
  const box = $('trackList');
  box.innerHTML = '';
  $('trackCountBadge').textContent = `${state.song.tracks.length} track${state.song.tracks.length === 1 ? '' : 's'}`;

  state.song.tracks.forEach((tr) => {
    const inst = INSTRUMENTS[tr.instrument] || INSTRUMENTS.harp;
    const row = document.createElement('div');
    row.className = `track-row${tr.enabled ? '' : ' muted'}`;

    const top = document.createElement('div');
    top.className = 'track-top';

    const label = document.createElement('label');
    label.className = 'track-check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = tr.enabled;
    cb.addEventListener('change', () => {
      tr.enabled = cb.checked;
      row.classList.toggle('muted', !tr.enabled);
      rebuildAndRender();
    });

    const dot = document.createElement('span');
    dot.className = 'track-dot';
    dot.style.background = inst.color;

    const name = document.createElement('span');
    name.className = 'track-name';
    name.textContent = tr.name;
    label.append(cb, dot, name);

    const cnt = document.createElement('span');
    cnt.className = 'track-notes';
    cnt.textContent = `${tr.notes.length} notes`;
    top.append(label, cnt);

    const sel = document.createElement('select');
    sel.setAttribute('aria-label', `Instrument for ${tr.name}`);
    for (const item of INSTRUMENT_LIST) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${item.label} (${item.blockLabel})`;
      if (item.id === tr.instrument) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => {
      tr.instrument = sel.value;
      dot.style.background = (INSTRUMENTS[tr.instrument] || INSTRUMENTS.harp).color;
      rebuildAndRender();
    });

    row.append(top, sel);
    box.appendChild(row);
  });
}

/* ── Piano Roll Visualization ── */

function renderPianoRoll() {
  const c = state.compiled;
  const canvas = $('pianoRollCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#0e0d0b';
  ctx.fillRect(0, 0, W, H);

  if (!c || c.playEvents.length === 0) {
    ctx.fillStyle = '#7b7368';
    ctx.font = '14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No active notes in this clip range — enable a track or increase Max Length.', W / 2, H / 2);
    $('timeReadout').textContent = '0.0s / 0.0s · 20 TPS';
    $('instLegend').innerHTML = '';
    return;
  }

  const leftPad = 56;
  const rightPad = 14;
  const topPad = 16;
  const bottomPad = 26;
  const plotW = W - leftPad - rightPad;
  const plotH = H - topPad - bottomPad;

  // Map each compiled chip to a vertical lane sorted by musical pitch (high on top, percussion at bottom)
  const voices = c.chips.map((ch) => {
    const inst = INSTRUMENTS[ch.instrument];
    const sortPitch = inst.percussion ? (10 - (ch.instrument === 'basedrum' ? 3 : ch.instrument === 'snare' ? 2 : 1)) : (inst.baseMidi + ch.noteVal);
    return { chip: ch, sortPitch };
  });
  voices.sort((a, b) => b.sortPitch - a.sortPitch);

  const laneMap = new Map();
  voices.forEach((v, i) => laneMap.set(v.chip.chipIndex, i));
  const laneCount = Math.max(1, voices.length);
  const laneH = Math.max(4, plotH / laneCount);

  // Horizontal lanes & pitch labels
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  voices.forEach((v, i) => {
    const y = topPad + i * laneH;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
      ctx.fillRect(leftPad, y, plotW, laneH);
    }
    if (laneH >= 11 || i % Math.ceil(11 / laneH) === 0) {
      ctx.fillStyle = INSTRUMENTS[v.chip.instrument].color;
      ctx.textAlign = 'right';
      ctx.fillText(v.chip.pitchName, leftPad - 6, y + laneH / 2);
    }
  });

  // Vertical time grid (every 2 seconds or 5 seconds)
  const dur = Math.max(1, c.durationSec + 0.5);
  const stepSec = dur <= 16 ? 2 : dur <= 45 ? 5 : 10;
  ctx.strokeStyle = '#23201b';
  ctx.lineWidth = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let s = 0; s <= dur; s += stepSec) {
    const x = leftPad + (s / dur) * plotW;
    ctx.beginPath();
    ctx.moveTo(x, topPad);
    ctx.lineTo(x, topPad + plotH);
    ctx.stroke();
    ctx.fillStyle = '#7b7368';
    ctx.fillText(`${s}s`, x, topPad + plotH + 6);
  }

  // Draw note hits
  const nowSec = state.playheadSec;
  const noteW = Math.max(4, Math.min(14, (0.18 / dur) * plotW));
  const usedInsts = new Set();

  for (const ev of c.playEvents) {
    usedInsts.add(ev.instrument);
    const lane = laneMap.get(ev.chipIndex);
    if (lane === undefined) continue;
    const x = leftPad + (ev.timeSec / dur) * plotW;
    const y = topPad + lane * laneH + 1;
    const h = Math.max(2.5, laneH - 2);
    const active = player.playing && Math.abs(ev.timeSec - nowSec) < 0.12;

    ctx.fillStyle = active ? '#fff4c7' : INSTRUMENTS[ev.instrument].color;
    ctx.fillRect(x, y, noteW, h);
  }

  // Playhead line
  const px = leftPad + (Math.min(dur, nowSec) / dur) * plotW;
  ctx.strokeStyle = '#d94632';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, topPad - 4);
  ctx.lineTo(px, topPad + plotH + 2);
  ctx.stroke();

  $('timeReadout').textContent = `${nowSec.toFixed(1)}s / ${c.durationSec.toFixed(1)}s · 20 TPS`;

  // Instrument color legend
  $('instLegend').innerHTML = Array.from(usedInsts).map((id) => {
    const inst = INSTRUMENTS[id];
    return `<span class="inst-pill"><span class="track-dot" style="background:${inst.color}"></span>${inst.label}</span>`;
  }).join('');
}

/* ── Top-Down Platform Map ── */

function renderPlatformMap() {
  const c = state.compiled;
  if (!c) return;

  const canvas = $('platformCanvas');
  const ctx = canvas.getContext('2d');
  const cols = c.platformW;
  const rows = c.platformD;
  const cell = Math.max(26, Math.min(48, Math.floor(540 / Math.max(cols, rows, 4))));
  const pad = 28;
  const cw = cols * cell + pad * 2;
  const ch = rows * cell + pad * 2;

  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }

  ctx.fillStyle = '#0d0c0a';
  ctx.fillRect(0, 0, cw, ch);

  // Subtle floor grid
  ctx.strokeStyle = '#1e1b17';
  ctx.lineWidth = 1;
  for (let x = 0; x <= cols; x++) {
    ctx.beginPath();
    ctx.moveTo(pad + x * cell, pad);
    ctx.lineTo(pad + x * cell, pad + rows * cell);
    ctx.stroke();
  }
  for (let z = 0; z <= rows; z++) {
    ctx.beginPath();
    ctx.moveTo(pad, pad + z * cell);
    ctx.lineTo(pad + cols * cell, pad + z * cell);
    ctx.stroke();
  }

  // Compass marker
  ctx.fillStyle = '#7b7368';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('NORTH (-Z)', cw / 2, 16);
  ctx.fillText('SOUTH (+Z)', cw / 2, ch - 8);

  const hl = state.highlightChip;
  ctx.textBaseline = 'middle';

  for (const ch of c.chips) {
    const dimmed = hl >= 0 && ch.chipIndex !== hl;
    const inst = INSTRUMENTS[ch.instrument];

    // Draw Note Block cell
    const nx = pad + ch.notePos.x * cell;
    const nz = pad + ch.notePos.z * cell;
    ctx.globalAlpha = dimmed ? 0.2 : 1;
    ctx.fillStyle = '#5c3b20';
    ctx.fillRect(nx + 2, nz + 2, cell - 4, cell - 4);
    ctx.strokeStyle = inst.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(nx + 3, nz + 3, cell - 6, cell - 6);
    ctx.fillStyle = '#f8f2e6';
    ctx.font = `700 ${Math.max(8, Math.floor(cell * 0.28))}px "JetBrains Mono", monospace`;
    ctx.fillText(ch.pitchName, nx + cell / 2, nz + cell / 2);

    // Draw Microchip cell
    const cx = pad + ch.chipPos.x * cell;
    const cz = pad + ch.chipPos.z * cell;
    ctx.fillStyle = c.colorCodeMicrochips ? ch.dye.hex : '#d93829';
    ctx.fillRect(cx + 2, cz + 2, cell - 4, cell - 4);
    ctx.fillStyle = c.colorCodeMicrochips ? ch.dye.text : '#ffffff';
    ctx.font = `700 ${Math.max(9, Math.floor(cell * 0.34))}px "JetBrains Mono", monospace`;
    ctx.fillText(String(ch.chipIndex + 1), cx + cell / 2, cz + cell / 2);

    // Tiny arrow showing WEAK output into Note Block
    ctx.fillStyle = '#ffffff';
    const arrow = ch.ioDirection === 'east' ? '→' : '←';
    const ax = ch.ioDirection === 'east' ? cx + cell - 5 : cx + 5;
    ctx.font = '9px sans-serif';
    ctx.fillText(arrow, ax, cz + cell - 7);

    ctx.globalAlpha = 1;
  }

  // Save geometry for hover/click lookup
  canvas._mapMeta = { pad, cell, cols, rows };

  // Filter dropdown
  const sel = $('mapFilterSelect');
  sel.innerHTML = `<option value="-1">Show All (${c.chips.length} Note Blocks)</option>`;
  c.chips.forEach((ch) => {
    const opt = document.createElement('option');
    opt.value = String(ch.chipIndex);
    opt.textContent = `#${ch.chipIndex + 1} · ${ch.programName} (${INSTRUMENTS[ch.instrument].label} ${ch.pitchName})`;
    if (ch.chipIndex === hl) opt.selected = true;
    sel.appendChild(opt);
  });

  // Checklist sidebar
  const list = $('stampChecklist');
  list.innerHTML = '';
  c.chips.forEach((ch) => {
    const inst = INSTRUMENTS[ch.instrument];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `check-row${ch.chipIndex === hl ? ' active' : ''}`;
    btn.innerHTML = `
      <span class="swatch" style="background:${c.colorCodeMicrochips ? ch.dye.hex : '#d93829'};color:${c.colorCodeMicrochips ? ch.dye.text : '#fff'}">${ch.chipIndex + 1}</span>
      <span><strong>${ch.programName}</strong><br><small style="color:var(--text-muted)">${inst.label} ${ch.pitchName} · Strip ${ch.strip + 1} R${ch.row + 1} ${ch.side}</small></span>
      <span class="mono">${ch.noteCount}×</span>
    `;
    btn.addEventListener('click', () => {
      state.highlightChip = state.highlightChip === ch.chipIndex ? -1 : ch.chipIndex;
      renderPlatformMap();
      // Also preview the note sound on click!
      player.triggerNote(ch.instrument, ch.noteVal, 0);
    });
    list.appendChild(btn);
  });
}

/* ── Floppy Disks & SVG Circuit Schematic ── */

function renderDiskList() {
  const c = state.compiled;
  if (!c) return;
  $('diskTotalLabel').textContent = `${c.chips.length + 1}`;
  const list = $('diskList');
  list.innerHTML = '';

  const mkItem = (active, swatchHtml, title, sub, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `disk-item${active ? ' active' : ''}`;
    btn.innerHTML = `
      ${swatchHtml}
      <span class="disk-item-body">
        <span class="disk-item-title">${title}</span>
        <span class="disk-item-sub">${sub}</span>
      </span>
    `;
    btn.addEventListener('click', onClick);
    list.appendChild(btn);
  };

  mkItem(
    state.selectedProgram === 'ctrl',
    `<span class="swatch" style="background:#e8e6df;color:#141413">▶</span>`,
    `${c.controller.programName}.snbt`,
    `Controller · Lever = Loop, Button = Once`,
    () => {
      state.selectedProgram = 'ctrl';
      renderDiskList();
      renderCircuitDetail();
    }
  );

  c.chips.forEach((ch) => {
    const inst = INSTRUMENTS[ch.instrument];
    mkItem(
      state.selectedProgram === ch.chipIndex,
      `<span class="swatch" style="background:${c.colorCodeMicrochips ? ch.dye.hex : '#d93829'};color:${c.colorCodeMicrochips ? ch.dye.text : '#fff'}">${ch.chipIndex + 1}</span>`,
      `${ch.programName}.snbt`,
      `${inst.label} ${ch.pitchName} · ${ch.noteCount} hits · ${ch.sequencerCount} seq`,
      () => {
        state.selectedProgram = ch.chipIndex;
        renderDiskList();
        renderCircuitDetail();
        player.triggerNote(ch.instrument, ch.noteVal, 0);
      }
    );
  });
}

function getSelectedProgram() {
  const c = state.compiled;
  if (!c) return null;
  if (state.selectedProgram === 'ctrl') {
    return {
      programName: c.controller.programName,
      subtitle: `Hand-placed Controller Microchip · Place a Lever (auto-loop every ${(c.controller.loopDelay / 20).toFixed(1)}s) or Button (play once) on TOP`,
      model: c.controller.model,
      snbt: c.controller.snbt,
      steps: [
        `I/O Input (UP face) → Pulse Throttler (1 tick) → OR Gate → Emitter Tag "${c.controller.tagLabel}" (Global: ON)`,
        `I/O Input (UP face) → Loop Sequencer (STRONG mode, ${c.controller.loopDelay} ticks, Auto Reset: ON) → OR Gate (re-triggers if Lever stays ON; stops if Button turns OFF)`,
        `Needs 1 I/O Port, 1 Pulse Throttler, 1 Sequencer, 1 OR Gate, 1 Tag, and ${c.controller.wireCount} Redstone Bits in your player inventory.`,
      ],
    };
  }
  const ch = c.chips[state.selectedProgram];
  if (!ch) return null;
  const inst = INSTRUMENTS[ch.instrument];
  return {
    programName: ch.programName,
    subtitle: `Note #${ch.chipIndex + 1} · ${inst.label} ${ch.pitchName} (note=${ch.noteVal}, ${inst.blockLabel} underneath) · Strip ${ch.strip + 1} Row ${ch.row + 1} (${ch.side})`,
    model: ch.model,
    snbt: ch.snbt,
    steps: [
      `Sensor Tag "${c.controller.tagLabel}" (Global: ON) triggers a chain of ${ch.sequencerCount} Sequencer${ch.sequencerCount === 1 ? '' : 's'} (WEAK mode, Auto Reset: ON) firing at exact 20 TPS timestamps.`,
      `${ch.orGateCount > 0 ? `${ch.orGateCount} OR Gate${ch.orGateCount === 1 ? '' : 's'} combine all ${ch.noteCount} note hits into` : 'Direct wire feeds'} 1 I/O Port outputting WEAK power ${ch.ioDirection.toUpperCase()} directly into the Note Block.`,
      `Needs 1 Tag, ${ch.sequencerCount} Sequencer${ch.sequencerCount === 1 ? '' : 's'}, ${ch.orGateCount} OR Gate${ch.orGateCount === 1 ? '' : 's'}, 1 I/O Port, and ${ch.wireCount} Redstone Bits in your player inventory.`,
    ],
  };
}

function shortLabelForComponent(logic) {
  switch (logic.type) {
    case 'little_big_redstone:io':
      return { title: 'I/O', sub: logic.config.direction.slice(0, 1).toUpperCase(), fill: '#9c2c22' };
    case 'little_big_redstone:pulse_throttler':
      return { title: '1t', sub: 'PLS', fill: '#8a5d1c' };
    case 'little_big_redstone:sequencer':
      return { title: 'SEQ', sub: String(logic.config.delay.__snbtRaw).replace('L', 't'), fill: '#6b4d1d' };
    case 'little_big_redstone:or_gate':
      return { title: 'OR', sub: `${logic.config.input_count}`, fill: '#4f4620' };
    case 'little_big_redstone:tag':
      return {
        title: logic.config.input ? 'TAG' : 'EMIT',
        sub: logic.config.label.split('/').pop(),
        fill: logic.config.input ? '#2e6b4f' : '#733059',
      };
    default:
      return { title: '?', sub: '', fill: '#444' };
  }
}

function renderCircuitDetail() {
  const info = getSelectedProgram();
  if (!info) return;

  $('circuitTitle').textContent = `${info.programName}.snbt`;
  $('circuitSubtitle').textContent = info.subtitle;
  $('snbtPreview').textContent = info.snbt;

  const stepsEl = $('circuitSteps');
  stepsEl.innerHTML = '';
  for (const s of info.steps) {
    const li = document.createElement('li');
    li.textContent = s;
    stepsEl.appendChild(li);
  }

  const svg = $('circuitSvg');
  const { components, wires } = info.model;
  const bySlot = new Map(components.map((e) => [e.slot, e]));

  const portPos = (entry, isInput, index) => {
    const sz = componentPixelSize(entry.logic);
    const total = isInput ? sz.inPorts : sz.outPorts;
    const px = isInput ? entry.x : (entry.x + sz.w);
    const step = sz.h / Math.max(1, total);
    const py = entry.y + step * (index + 0.5);
    return { x: px, y: py };
  };

  let out = `<defs>
    <pattern id="pcbGrid" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#1f2922" stroke-width="0.7"/>
    </pattern>
  </defs>
  <rect width="${BOARD_WIDTH}" height="${BOARD_HEIGHT}" fill="#121814"/>
  <rect width="${BOARD_WIDTH}" height="${BOARD_HEIGHT}" fill="url(#pcbGrid)"/>`;

  for (const w of wires) {
    const a = portPos(bySlot.get(w.output.slot), false, w.output.index);
    const b = portPos(bySlot.get(w.input.slot), true, w.input.index);
    const midX = (a.x + b.x) / 2;
    out += `<path d="M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}" fill="none" stroke="#e2523d" stroke-width="1.3" stroke-opacity="0.72"/>`;
  }

  for (const entry of components) {
    const sz = componentPixelSize(entry.logic);
    const lbl = shortLabelForComponent(entry.logic);
    out += `<g>
      <rect x="${entry.x}" y="${entry.y}" width="${sz.w}" height="${sz.h}" rx="2.5" fill="${lbl.fill}" stroke="#e7dfd1" stroke-width="0.9"/>
      <text x="${entry.x + sz.w / 2}" y="${entry.y + sz.h / 2 + 2.2}" text-anchor="middle" fill="#fff" font-family="JetBrains Mono, monospace" font-size="5.8" font-weight="700">${lbl.title}${lbl.sub && sz.w >= 32 ? ' ' + lbl.sub : ''}</text>
    </g>`;
  }

  svg.innerHTML = out;
}

/* ── Stats & Materials ── */

function renderStats() {
  const c = state.compiled;
  if (!c) return;
  $('statNoteBlocks').textContent = String(c.chips.length);
  $('statNotes').textContent = c.totalNoteHits.toLocaleString();
  $('statDuration').textContent = `${c.durationSec.toFixed(1)}s`;
  $('statDisks').textContent = `${c.chips.length} + Ctrl`;
  $('statPlatform').textContent = `${c.platformW} × 2 × ${c.platformD}`;
  $('clipBadge').textContent = `${state.startSec}s – ${(state.startSec + c.durationSec * state.speed).toFixed(1)}s`;
  $('prefixPreview').textContent = `Tag: ${c.controller.tagLabel} · Ctrl: ${c.controller.programName}.snbt`;
}

function renderMaterials() {
  const c = state.compiled;
  if (!c) return;

  const fmtStacks = (n) => {
    if (n < 64) return `${n}`;
    const s = Math.floor(n / 64);
    const r = n % 64;
    return r ? `${n} (${s}×64 + ${r})` : `${n} (${s}×64)`;
  };

  $('blockMatList').innerHTML = c.blocks.map((b) => `
    <div class="mat-row">
      <span class="mat-row-left">
        <span class="mat-dot" style="background:${b.hex}"></span>
        <span>${b.label}</span>
      </span>
      <span class="mat-count">${fmtStacks(b.count)}</span>
    </div>
  `).join('');

  $('logicMatList').innerHTML = c.logicItems.map((item) => `
    <div class="mat-row">
      <span class="mat-row-left"><span>${item.label}</span></span>
      <span class="mat-count">${fmtStacks(item.count)}</span>
    </div>
  `).join('');

  $('buildGuideSteps').innerHTML = `
    <li><strong>Download Disks (.zip)</strong> and extract all <code>.snbt</code> files into your local ATM11 folder (no server access needed): <code>&lt;your ATM11 folder&gt;/little_big_redstone/microchips/</code></li>
    <li><strong>Paste the platform on flat solid ground</strong> using Building Gadgets 2 (<em>Copy BG2 JSON</em> → Template Manager → Paste). Every Note Block arrives <strong>already tuned</strong> with its exact instrument block underneath (keep 1 block of air above the Note Blocks so they make sound).</li>
    <li><strong>Move the Logic Parts into your regular player inventory</strong> (not inside a Logic Array bag!).</li>
    <li><strong>Place 1 White Microchip by hand</strong> anywhere nearby, place a <strong>Lever</strong> (auto-loop) or <strong>Button</strong> (play once) on <strong>TOP</strong> of it, load <code>${c.controller.programName}</code> onto your Floppy Disk, and Right-Click the Controller Microchip.</li>
    <li><strong>Stamp each Note Block's Microchip</strong> following the <em>Platform Map</em> (<code>${c.prefix}_n1</code> .. <code>${c.prefix}_n${Math.max(1, c.chips.length)}</code>). Flip the Lever / press the Button — your song plays immediately in sync at 20 TPS!</li>
  `;
}

/* ── Exports ── */

function handleDownloadZip() {
  const c = state.compiled;
  if (!c) return;
  const entries = [
    { name: `${c.controller.programName}.snbt`, content: c.controller.snbt },
    ...c.chips.map((ch) => ({ name: `${ch.programName}.snbt`, content: ch.snbt })),
    { name: 'INSTALL_README.txt', content: buildMusicReadme(c) },
  ];
  const bytes = buildZip(entries);
  downloadBlob(new Blob([bytes], { type: 'application/zip' }), `${c.prefix}_lbr_music.zip`);
  showToast(`Downloaded ${c.chips.length + 1} Floppy Disk .snbt files (.zip)`);
}

function handleCopyBg2() {
  try {
    const bg2 = buildMusicBg2Json(state.compiled);
    const payload = JSON.stringify({
      name: bg2.name,
      statePosArrayList: bg2.statePosArrayList,
      requiredItems: bg2.requiredItems,
    });
    copyText(payload, `Copied BG2 JSON (${bg2.dims.sx}×${bg2.dims.sy}×${bg2.dims.sz}, ${state.compiled.chips.length} pre-tuned Note Blocks)`);
  } catch (err) {
    showToast(err.message);
  }
}

function handleDownloadBg2() {
  try {
    const bg2 = buildMusicBg2Json(state.compiled);
    const payload = JSON.stringify({
      name: bg2.name,
      statePosArrayList: bg2.statePosArrayList,
      requiredItems: bg2.requiredItems,
    }, null, 2);
    downloadBlob(new Blob([payload], { type: 'application/json' }), `${bg2.name}_bg2.json`);
    showToast(`Downloaded ${bg2.name}_bg2.json`);
  } catch (err) {
    showToast(err.message);
  }
}

/* ── Init & Event Listeners ── */

function init() {
  // Built-in song buttons
  const box = $('songButtons');
  BUILTIN_SONGS.forEach((s) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.id = s.id;
    btn.textContent = s.name;
    btn.addEventListener('click', () => loadBuiltinSong(s.id));
    box.appendChild(btn);
  });

  // MIDI file dropzone
  const dz = $('dropZone');
  $('midiInput').addEventListener('change', (e) => {
    handleMidiFile(e.target.files?.[0]);
    e.target.value = '';
  });
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('dragover');
    handleMidiFile(e.dataTransfer.files?.[0]);
  });

  // Timing & arrangement controls
  $('speedInput').addEventListener('input', (e) => {
    state.speed = Number(e.target.value);
    $('speedVal').textContent = `${state.speed.toFixed(2)}×`;
    rebuildAndRender();
  });
  $('transposeInput').addEventListener('input', (e) => {
    state.transpose = Number(e.target.value);
    $('transposeVal').textContent = state.transpose > 0 ? `+${state.transpose}` : String(state.transpose);
    rebuildAndRender();
  });
  $('startSecInput').addEventListener('change', (e) => {
    state.startSec = Math.max(0, Number(e.target.value) || 0);
    rebuildAndRender();
  });
  $('maxDurInput').addEventListener('change', (e) => {
    state.maxDurationSec = Math.max(4, Math.min(180, Number(e.target.value) || 60));
    rebuildAndRender();
  });
  $('prefixInput').addEventListener('input', (e) => {
    state.prefix = sanitizePrefix(e.target.value);
    rebuildAndRender();
  });
  $('colorCodeInput').addEventListener('change', (e) => {
    state.colorCodeMicrochips = e.target.checked;
    rebuildAndRender();
  });

  // Tabs
  document.querySelectorAll('.tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      state.activeTab = tabBtn.dataset.tab;
      document.querySelectorAll('.tab').forEach((b) => {
        const active = b.dataset.tab === state.activeTab;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.hidden = panel.id !== `tab-${state.activeTab}`;
      });
    });
  });

  // Audio player controls
  player.loop = true;
  player.onProgress = (sec) => {
    state.playheadSec = sec;
    if (state.activeTab === 'player') renderPianoRoll();
  };
  player.onStop = () => {
    state.playheadSec = 0;
    $('playBtn').textContent = '▶ Play Preview';
    renderPianoRoll();
  };

  $('playBtn').addEventListener('click', () => {
    if (player.playing) {
      player.pause();
      $('playBtn').textContent = '▶ Play Preview';
    } else {
      player.play();
      $('playBtn').textContent = '❚❚ Pause';
    }
  });
  $('stopBtn').addEventListener('click', () => player.stop(true));
  $('loopInput').addEventListener('change', (e) => { player.loop = e.target.checked; });

  // Click on Piano Roll to scrub
  $('pianoRollCanvas').addEventListener('click', (e) => {
    const c = state.compiled;
    if (!c) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    const leftPad = 56;
    const plotW = e.currentTarget.width - leftPad - 14;
    const frac = Math.max(0, Math.min(1, (relX - leftPad) / plotW));
    const sec = frac * (c.durationSec + 0.5);
    state.playheadSec = Math.min(c.durationSec, sec);
    if (player.playing) player.play(state.playheadSec);
    else renderPianoRoll();
  });

  // Platform map hover & click
  const mapCanvas = $('platformCanvas');
  const findChipAt = (ev) => {
    const c = state.compiled;
    const meta = mapCanvas._mapMeta;
    if (!c || !meta) return null;
    const rect = mapCanvas.getBoundingClientRect();
    const mx = ((ev.clientX - rect.left) / rect.width) * mapCanvas.width;
    const my = ((ev.clientY - rect.top) / rect.height) * mapCanvas.height;
    const gx = Math.floor((mx - meta.pad) / meta.cell);
    const gz = Math.floor((my - meta.pad) / meta.cell);
    return c.chips.find(
      (ch) => (ch.chipPos.x === gx && ch.chipPos.z === gz) || (ch.notePos.x === gx && ch.notePos.z === gz)
    ) || null;
  };

  mapCanvas.addEventListener('pointermove', (ev) => {
    const ch = findChipAt(ev);
    if (!ch) return;
    const inst = INSTRUMENTS[ch.instrument];
    $('mapHoverInfo').textContent = `#${ch.chipIndex + 1} (${ch.programName}.snbt) · ${ch.chipColorLabel} → ${inst.label} ${ch.pitchName} (note=${ch.noteVal}, ${inst.blockLabel} underneath) · ${ch.noteCount} hits`;
  });

  mapCanvas.addEventListener('click', (ev) => {
    const ch = findChipAt(ev);
    if (!ch) return;
    state.highlightChip = state.highlightChip === ch.chipIndex ? -1 : ch.chipIndex;
    renderPlatformMap();
    player.triggerNote(ch.instrument, ch.noteVal, 0);
  });

  $('mapFilterSelect').addEventListener('change', (e) => {
    state.highlightChip = Number(e.target.value);
    renderPlatformMap();
  });

  // Exports
  $('downloadZipBtn').addEventListener('click', handleDownloadZip);
  $('downloadZipBtn2').addEventListener('click', handleDownloadZip);
  $('copyBg2Btn').addEventListener('click', handleCopyBg2);
  $('copyBg2Btn2').addEventListener('click', handleCopyBg2);
  $('downloadBg2Btn').addEventListener('click', handleDownloadBg2);

  $('copySnbtBtn').addEventListener('click', () => {
    const info = getSelectedProgram();
    if (info) copyText(info.snbt, `Copied ${info.programName}.snbt`);
  });
  $('downloadSnbtBtn').addEventListener('click', () => {
    const info = getSelectedProgram();
    if (info) {
      downloadBlob(new Blob([info.snbt], { type: 'text/plain;charset=utf-8' }), `${info.programName}.snbt`);
      showToast(`Downloaded ${info.programName}.snbt`);
    }
  });

  loadBuiltinSong('korobeiniki');
}

init();
