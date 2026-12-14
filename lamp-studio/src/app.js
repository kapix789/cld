import { decodeGif, sampleFrames, PRESETS } from './gif.js';
import {
  BOARD_WIDTH,
  BOARD_HEIGHT,
  WALL_FACINGS,
  sanitizePrefix,
  quantizeFrameRgba,
  simplifyPatterns,
  compileAnimation,
  buildBg2Json,
  buildBundleReadme,
  componentPixelSize,
} from './lbr.js';
import { buildZip } from './zip.js';

const $ = (id) => document.getElementById(id);

const state = {
  width: 16,
  height: 16,
  frameCount: 6,
  ticksPerFrame: 6,
  prefix: 'heart',
  facing: 'south',
  colorCodeMicrochips: true,
  maxDisks: 16,

  // Conversion settings (used when sourceRgbaFrames is non-null)
  sourceMode: 'preset', // 'preset' | 'gif' | 'images' | 'manual'
  sourceName: 'Pulsing Heart',
  sourceRgbaFrames: null, // Array<{ width, height, data }>
  fit: 'cover',
  dither: 'threshold',
  threshold: 128,
  contrast: 0,
  invert: false,

  // Active binary frames (before optional maxDisks simplification) & compiled result
  rawFrames: [],      // Array<Uint8Array>
  effectiveFrames: [], // Array<Uint8Array>
  compiled: null,

  // Playback & UI state
  playing: true,
  currentFrame: 0,
  activeTab: 'preview',
  stampView: 'back', // 'back' | 'front'
  spotlightDisk: -1, // -1 = all
  selectedProgram: 'clock', // 'clock' | diskIndex (number)
  lastFrameTime: 0,
  toastTimer: null,
};

/* ── Toast & Downloads ── */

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

/* ── Frame Loading & Recompilation ── */

function loadPreset(presetId) {
  const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  state.sourceMode = 'preset';
  state.sourceName = preset.name;
  state.sourceRgbaFrames = null;
  state.width = preset.width;
  state.height = preset.height;
  state.frameCount = preset.frameCount;
  state.ticksPerFrame = preset.ticksPerFrame;
  state.prefix = sanitizePrefix(preset.id);
  state.rawFrames = preset.build();
  state.currentFrame = 0;

  syncControlsFromState();
  rebuildAndRender();
}

function resizeRawFrames(newW, newH) {
  const oldW = state.width;
  const oldH = state.height;
  state.rawFrames = state.rawFrames.map((src) => {
    const dst = new Uint8Array(newW * newH);
    for (let y = 0; y < newH; y++) {
      const sy = Math.min(oldH - 1, Math.floor((y * oldH) / newH));
      for (let x = 0; x < newW; x++) {
        const sx = Math.min(oldW - 1, Math.floor((x * oldW) / newW));
        dst[y * newW + x] = src[sy * oldW + sx];
      }
    }
    return dst;
  });
  state.width = newW;
  state.height = newH;
}

function adjustFrameCount(newCount) {
  const n = Math.max(2, Math.min(10, Math.round(newCount)));
  state.frameCount = n;
  if (state.sourceRgbaFrames) {
    reconvertSourceFrames();
  } else {
    while (state.rawFrames.length < n) {
      const last = state.rawFrames[state.rawFrames.length - 1] || new Uint8Array(state.width * state.height);
      state.rawFrames.push(new Uint8Array(last));
    }
    if (state.rawFrames.length > n) {
      state.rawFrames = state.rawFrames.slice(0, n);
    }
  }
  if (state.currentFrame >= n) state.currentFrame = 0;
}

function reconvertSourceFrames() {
  if (!state.sourceRgbaFrames || state.sourceRgbaFrames.length === 0) return;
  const sampled = sampleFrames(state.sourceRgbaFrames, state.frameCount);
  state.rawFrames = sampled.map((rgba) =>
    quantizeFrameRgba(rgba, state.width, state.height, {
      fit: state.fit,
      dither: state.dither,
      threshold: state.threshold,
      contrast: state.contrast,
      invert: state.invert,
    })
  );
}

function rebuildAndRender() {
  state.effectiveFrames = state.maxDisks > 0
    ? simplifyPatterns(state.rawFrames, state.width, state.height, state.maxDisks)
    : state.rawFrames.map((f) => new Uint8Array(f));

  state.compiled = compileAnimation({
    frames: state.effectiveFrames,
    width: state.width,
    height: state.height,
    ticksPerFrame: state.ticksPerFrame,
    prefix: state.prefix,
    facing: state.facing,
    colorCodeMicrochips: state.colorCodeMicrochips,
  });

  if (
    typeof state.selectedProgram === 'number' &&
    state.selectedProgram >= state.compiled.disks.length
  ) {
    state.selectedProgram = 'clock';
  }
  if (state.spotlightDisk >= state.compiled.disks.length) {
    state.spotlightDisk = -1;
  }

  renderStats();
  renderLampWall();
  renderFrameStrip();
  renderStampMap();
  renderDiskList();
  renderCircuitDetail();
  renderMaterials();
}

/* ── File Input (Animated GIF or multiple static images) ── */

async function readImageToRgba(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Failed to decode ${file.name}`));
      el.src = url;
    });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, c.width, c.height);
    return { width: c.width, height: c.height, data: imgData.data };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function handleFiles(fileList) {
  const files = Array.from(fileList || []);
  if (files.length === 0) return;

  try {
    if (files.length === 1 && (/\.gif$/i.test(files[0].name) || files[0].type === 'image/gif')) {
      const buf = await files[0].arrayBuffer();
      const decoded = decodeGif(buf);
      state.sourceMode = 'gif';
      state.sourceName = files[0].name;
      state.sourceRgbaFrames = decoded.frames;
      state.frameCount = Math.max(2, Math.min(10, decoded.frames.length));
      // Estimate good tick delay from average GIF frame delay (clamped 4..16 ticks)
      const avgMs = decoded.frames.reduce((s, f) => s + (f.delayMs || 100), 0) / decoded.frames.length;
      const stride = decoded.frames.length / state.frameCount;
      state.ticksPerFrame = Math.max(4, Math.min(16, Math.round((avgMs * stride) / 50)));
      state.prefix = sanitizePrefix(files[0].name.replace(/\.[^.]+$/, ''));
      state.currentFrame = 0;

      reconvertSourceFrames();
      syncControlsFromState();
      rebuildAndRender();
      showToast(`Loaded GIF (${decoded.frames.length} frames → ${state.frameCount} lamp frames)`);
      return;
    }

    // Multiple static frames (sort naturally by filename)
    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const rgbaFrames = [];
    for (const f of files.slice(0, 10)) {
      if (/\.gif$/i.test(f.name) || f.type === 'image/gif') {
        const decoded = decodeGif(await f.arrayBuffer());
        rgbaFrames.push(decoded.frames[0]);
      } else {
        rgbaFrames.push(await readImageToRgba(f));
      }
    }
    if (rgbaFrames.length === 1) {
      rgbaFrames.push(rgbaFrames[0]);
    }
    state.sourceMode = 'images';
    state.sourceName = `${files.length} image${files.length > 1 ? 's' : ''}`;
    state.sourceRgbaFrames = rgbaFrames;
    state.frameCount = Math.max(2, Math.min(10, rgbaFrames.length));
    state.prefix = sanitizePrefix(files[0].name.replace(/\.[^.]+$/, ''));
    state.currentFrame = 0;

    reconvertSourceFrames();
    syncControlsFromState();
    rebuildAndRender();
    showToast(`Loaded ${rgbaFrames.length} frames`);
  } catch (err) {
    showToast(`Could not load file: ${err.message}`);
  }
}

/* ── Rendering: Redstone Lamp Wall ── */

function drawLampCell(ctx, x, y, size, lit) {
  const pad = Math.max(1, Math.floor(size * 0.06));
  const inner = size - pad * 2;
  // Dark wooden/iron lamp frame
  ctx.fillStyle = lit ? '#613c15' : '#261c12';
  ctx.fillRect(x, y, size, size);

  if (lit) {
    const grad = ctx.createRadialGradient(
      x + size * 0.45, y + size * 0.42, size * 0.08,
      x + size * 0.5, y + size * 0.5, size * 0.68
    );
    grad.addColorStop(0, '#fff1b5');
    grad.addColorStop(0.55, '#f4bc4b');
    grad.addColorStop(1, '#b86c1c');
    ctx.fillStyle = grad;
    ctx.fillRect(x + pad, y + pad, inner, inner);

    // Subtle Redstone Lamp grid lines when cells are large enough
    if (size >= 16) {
      ctx.strokeStyle = 'rgba(110, 58, 12, 0.36)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + pad + 0.5, y + pad + 0.5, inner - 1, inner - 1);
      ctx.beginPath();
      ctx.moveTo(x + size / 2, y + pad);
      ctx.lineTo(x + size / 2, y + size - pad);
      ctx.moveTo(x + pad, y + size / 2);
      ctx.lineTo(x + size - pad, y + size / 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#3d2c1d';
    ctx.fillRect(x + pad, y + pad, inner, inner);
    if (size >= 16) {
      ctx.fillStyle = '#4c3826';
      const inset = Math.max(2, Math.floor(size * 0.22));
      ctx.fillRect(x + inset, y + inset, size - inset * 2, size - inset * 2);
      ctx.strokeStyle = 'rgba(20, 14, 9, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + size / 2, y + pad);
      ctx.lineTo(x + size / 2, y + size - pad);
      ctx.moveTo(x + pad, y + size / 2);
      ctx.lineTo(x + size - pad, y + size / 2);
      ctx.stroke();
    }
  }
}

function renderLampWall() {
  const canvas = $('lampCanvas');
  const { width: W, height: H, effectiveFrames, currentFrame } = state;
  const frame = effectiveFrames[currentFrame];
  if (!frame) return;

  const maxDim = 540;
  const cell = Math.max(8, Math.min(34, Math.floor(maxDim / Math.max(W, H))));
  const cw = W * cell;
  const ch = H * cell;
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f0d0b';
  ctx.fillRect(0, 0, cw, ch);

  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      drawLampCell(ctx, x * cell, y * cell, cell, frame[row + x] === 1);
    }
  }

  $('frameIndicator').textContent = `Frame ${currentFrame + 1} / ${state.frameCount}`;
}

function renderFrameStrip() {
  const strip = $('frameStrip');
  const { width: W, height: H, effectiveFrames, currentFrame } = state;
  strip.innerHTML = '';

  effectiveFrames.forEach((frame, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `frame-thumb${idx === currentFrame ? ' active' : ''}`;
    btn.dataset.frame = String(idx);

    const thumb = document.createElement('canvas');
    thumb.width = W;
    thumb.height = H;
    const ctx = thumb.getContext('2d');
    const img = ctx.createImageData(W, H);
    for (let i = 0; i < frame.length; i++) {
      const lit = frame[i] === 1;
      img.data[i * 4] = lit ? 245 : 46;
      img.data[i * 4 + 1] = lit ? 192 : 34;
      img.data[i * 4 + 2] = lit ? 78 : 24;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    const label = document.createElement('span');
    label.textContent = `F${idx + 1}`;
    btn.append(thumb, label);
    btn.addEventListener('click', () => {
      state.playing = false;
      $('playBtn').textContent = 'Play';
      state.currentFrame = idx;
      renderLampWall();
      updateFrameStripActive();
    });
    strip.appendChild(btn);
  });
}

function updateFrameStripActive() {
  const buttons = $('frameStrip').querySelectorAll('.frame-thumb');
  buttons.forEach((b, idx) => b.classList.toggle('active', idx === state.currentFrame));
}

/* ── Rendering: Stamp Map (Back View) ── */

function renderStampMap() {
  const c = state.compiled;
  if (!c) return;

  const canvas = $('stampCanvas');
  const { width: W, height: H, pixelDiskMap, disks } = c;
  const maxDim = 540;
  const cell = Math.max(10, Math.min(34, Math.floor(maxDim / Math.max(W, H))));
  const cw = W * cell;
  const ch = H * cell;
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0e0d0b';
  ctx.fillRect(0, 0, cw, ch);

  const mirror = state.stampView === 'back';
  const spotlight = state.spotlightDisk;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(8, Math.floor(cell * 0.42))}px "JetBrains Mono", monospace`;

  for (let row = 0; row < H; row++) {
    for (let drawCol = 0; drawCol < W; drawCol++) {
      const col = mirror ? (W - 1 - drawCol) : drawCol;
      const dIdx = pixelDiskMap[row * W + col];
      const x = drawCol * cell;
      const y = row * cell;

      const dimmed = spotlight >= 0 && dIdx !== spotlight;

      if (dIdx === -1) {
        ctx.fillStyle = '#181613';
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      } else if (dIdx === -2) {
        ctx.fillStyle = dimmed ? '#351715' : '#a8201a';
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        if (cell >= 14) {
          ctx.fillStyle = dimmed ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)';
          ctx.fillText('R', x + cell / 2, y + cell / 2 + 0.5);
        }
      } else {
        const disk = disks[dIdx];
        ctx.fillStyle = disk.dye.hex;
        ctx.globalAlpha = dimmed ? 0.14 : 1;
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);

        if (disk.overflowColor && !dimmed) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
        }

        if (cell >= 14) {
          ctx.fillStyle = disk.dye.text;
          ctx.fillText(String(dIdx + 1), x + cell / 2, y + cell / 2 + 0.5);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  // Update legend & spotlight dropdown
  $('legendStaticOn').textContent = `${c.staticOnCount} px`;
  $('legendStaticOff').textContent = `${c.staticOffCount} px`;

  const sel = $('spotlightSelect');
  sel.innerHTML = `<option value="-1">Show All Disks (${disks.length})</option>`;
  disks.forEach((d, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = `Disk #${idx + 1} · ${d.chipColorLabel} (${d.pixelCount} px)`;
    if (idx === spotlight) opt.selected = true;
    sel.appendChild(opt);
  });

  const list = $('stampDiskList');
  list.innerHTML = '';
  disks.forEach((d, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `legend-row${idx === spotlight ? ' active' : ''}`;
    btn.innerHTML = `
      <span class="swatch" style="background:${d.dye.hex};color:${d.dye.text}">${idx + 1}</span>
      <span><strong>${d.programName}</strong><br><small style="color:var(--text-muted)">${d.chipColorLabel} · ${d.bitString}</small></span>
      <span class="mono">${d.pixelCount}</span>
    `;
    btn.addEventListener('click', () => {
      state.spotlightDisk = state.spotlightDisk === idx ? -1 : idx;
      renderStampMap();
    });
    list.appendChild(btn);
  });
}

/* ── Rendering: Floppy Disks & Visual Circuit Schematic ── */

function renderDiskList() {
  const c = state.compiled;
  if (!c) return;
  $('diskTotalLabel').textContent = `${c.disks.length + 1}`;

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
    state.selectedProgram === 'clock',
    `<span class="swatch" style="background:#d94632;color:#fff">⏱</span>`,
    `${c.clock.programName}.snbt`,
    `Clock · ${c.frameCount} frames @ ${c.ticksPerFrame}t (${c.fps} FPS)`,
    () => {
      state.selectedProgram = 'clock';
      renderDiskList();
      renderCircuitDetail();
    }
  );

  c.disks.forEach((d, idx) => {
    mkItem(
      state.selectedProgram === idx,
      `<span class="swatch" style="background:${d.dye.hex};color:${d.dye.text}">${idx + 1}</span>`,
      `${d.programName}.snbt`,
      `${d.pixelCount} px · ${d.bitString} · ${d.gateType.toUpperCase()}`,
      () => {
        state.selectedProgram = idx;
        renderDiskList();
        renderCircuitDetail();
      }
    );
  });
}

function getSelectedCircuitObject() {
  const c = state.compiled;
  if (!c) return null;
  if (state.selectedProgram === 'clock') {
    return {
      isClock: true,
      programName: c.clock.programName,
      subtitle: `Place 1 Microchip by hand · Cycles ${c.frameCount} wireless Tags (${c.clock.tagLabels[0]} .. ${c.clock.tagLabels[c.frameCount - 1]}) every ${c.ticksPerFrame} ticks`,
      model: c.clock.model,
      snbt: c.clock.snbt,
      steps: [
        `Battery (strength 15) → Sequencer (mode: Weak, delay: ${c.ticksPerFrame} ticks, Auto Reset: ON)`,
        `Sequencer → Selector (mode: Counter, outputs: ${c.frameCount}, Pass Signal: OFF) into INCREMENT port (bottom input)`,
        `Selector outputs 1..${c.frameCount} → ${c.frameCount} Emitter Tags labeled ${c.clock.tagLabels.join(', ')} (Global: ON)`,
      ],
    };
  }
  const d = c.disks[state.selectedProgram] || c.disks[0];
  if (!d) return null;
  const gateText = d.gateType === 'direct'
    ? `Wire Sensor Tag "${d.tagLabels[0]}" directly into I/O Port`
    : d.gateType === 'not'
      ? `Wire Sensor Tag "${d.tagLabels[0]}" → NOT Gate → I/O Port`
      : `Wire ${d.tagLabels.length} Sensor Tags (${d.tagLabels.join(', ')}) → ${d.gateType.toUpperCase()} Gate (${d.tagLabels.length} inputs) → I/O Port`;
  return {
    isClock: false,
    programName: d.programName,
    subtitle: `Disk #${d.diskIndex + 1} · Stamp on ${d.pixelCount} ${d.chipColorLabel}${d.pixelCount > 1 ? 's' : ''} · Pattern ${d.bitString}`,
    model: d.model,
    snbt: d.snbt,
    steps: [
      gateText,
      `I/O Port set to Output, direction ${WALL_FACINGS[c.facing].ioDirection.toUpperCase()}, Power Type: WEAK (prevents bleed into adjacent lamps)`,
      `Uses ${d.wireCount} Redstone Bit${d.wireCount > 1 ? 's' : ''} per Microchip (${d.wireCount * d.pixelCount} total for this disk)`,
    ],
  };
}

function shortLabelForComponent(logic) {
  switch (logic.type) {
    case 'little_big_redstone:battery': return { title: 'BAT', sub: '15', fill: '#943c22' };
    case 'little_big_redstone:sequencer': return { title: 'SEQ', sub: `${logic.config.delay.__snbtRaw}`, fill: '#7c561f' };
    case 'little_big_redstone:selector': return { title: 'SEL', sub: `×${logic.config.outputs}`, fill: '#2a5a78' };
    case 'little_big_redstone:tag':
      return {
        title: logic.config.input ? 'TAG→' : '→TAG',
        sub: logic.config.label.split('/').pop(),
        fill: logic.config.input ? '#2e6b4f' : '#733059',
      };
    case 'little_big_redstone:or_gate': return { title: 'OR', sub: `${logic.config.input_count}in`, fill: '#574b24' };
    case 'little_big_redstone:nor_gate': return { title: 'NOR', sub: `${logic.config.input_count}in`, fill: '#6c3824' };
    case 'little_big_redstone:not_gate': return { title: 'NOT', sub: '', fill: '#6c3824' };
    case 'little_big_redstone:io': return { title: 'I/O', sub: logic.config.direction.slice(0, 1).toUpperCase(), fill: '#9c2c22' };
    default: return { title: '?', sub: '', fill: '#444' };
  }
}

function renderCircuitDetail() {
  const info = getSelectedCircuitObject();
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

  // Draw crisp SVG schematic mirroring the 480x256 Microchip board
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

  // Wires
  for (const w of wires) {
    const a = portPos(bySlot.get(w.output.slot), false, w.output.index);
    const b = portPos(bySlot.get(w.input.slot), true, w.input.index);
    const midX = (a.x + b.x) / 2;
    out += `<path d="M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}" fill="none" stroke="#e2523d" stroke-width="2" stroke-opacity="0.88"/>`;
  }

  // Components
  for (const entry of components) {
    const sz = componentPixelSize(entry.logic);
    const lbl = shortLabelForComponent(entry.logic);
    out += `<g>
      <rect x="${entry.x}" y="${entry.y}" width="${sz.w}" height="${sz.h}" rx="3" fill="${lbl.fill}" stroke="#e7dfd1" stroke-width="1"/>
      <text x="${entry.x + sz.w / 2}" y="${entry.y + sz.h / 2 + 2.5}" text-anchor="middle" fill="#fff" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">${lbl.title}</text>`;
    if (lbl.sub) {
      const labelX = entry.logic.type === 'little_big_redstone:tag'
        ? (entry.logic.config.input ? entry.x - 4 : entry.x + sz.w + 4)
        : entry.x + sz.w / 2;
      const anchor = entry.logic.type === 'little_big_redstone:tag'
        ? (entry.logic.config.input ? 'end' : 'start')
        : 'middle';
      const labelY = entry.logic.type === 'little_big_redstone:tag'
        ? entry.y + sz.h / 2 + 3
        : entry.y + sz.h + 9;
      out += `<text x="${labelX}" y="${labelY}" text-anchor="${anchor}" fill="#cfc7b8" font-family="JetBrains Mono, monospace" font-size="7.5">${lbl.sub}</text>`;
    }
    out += `</g>`;
  }

  svg.innerHTML = out;
}

/* ── Rendering: Stats, Materials & Survival Guide ── */

function renderStats() {
  const c = state.compiled;
  if (!c) return;
  const totalLamps = c.width * c.height;
  $('statLamps').textContent = totalLamps.toLocaleString();
  $('statChips').textContent = c.animatedCount.toLocaleString();
  $('statStatic').textContent = `${c.staticOnCount} / ${c.staticOffCount}`;
  $('statDisks').textContent = `${c.disks.length} + Clock`;
  $('statBg2').textContent = `${(totalLamps * 2).toLocaleString()} cells`;
  $('wallDimBadge').textContent = `${c.width} × ${c.height}`;
  $('prefixPreview').textContent = `Tags: ${c.prefix}/f1..f${c.frameCount} · Clock: ${c.clock.programName}.snbt`;
  $('facingHint').textContent = WALL_FACINGS[c.facing].hint;

  const delayHint = $('lampDelayHint');
  if (c.ticksPerFrame < 4) {
    delayHint.textContent = 'Heads up: Minecraft Redstone Lamps take 4 ticks to turn off, so < 4 ticks/frame can smear slightly.';
    delayHint.classList.add('warn');
  } else {
    delayHint.textContent = 'Redstone Lamps take 4 ticks to turn off — 4–8 ticks/frame looks crispest in-game.';
    delayHint.classList.remove('warn');
  }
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
    <li><strong>Download the Disks (.zip)</strong> and extract all <code>.snbt</code> files into your Minecraft instance folder: <code>&lt;minecraft&gt;/little_big_redstone/microchips/</code></li>
    <li><strong>Paste the Lamp Wall</strong> with Building Gadgets 2 (click <em>Copy BG2 JSON</em> → Template Manager → Paste). This places all <strong>${c.width * c.height} Redstone Lamps</strong>, <strong>${c.staticOnCount} Redstone Blocks</strong>, and <strong>${c.animatedCount} ${c.colorCodeMicrochips ? 'color-coded ' : ''}Microchips</strong> in 1 click (only 2 blocks thick!).</li>
    <li><strong>Load your Logic Array</strong> with the parts listed in <em>Logic Array Parts</em> above and keep it in your inventory.</li>
    <li><strong>Place 1 Clock Microchip by hand</strong> anywhere nearby. Hold any Floppy Disk, Right-Click in the air, type <code>${c.clock.programName}</code>, click <strong>Load</strong>, then Right-Click your Clock Microchip to install it.</li>
    <li><strong>Stamp the back of the wall:</strong> For each of the <strong>${c.disks.length} pixel disks</strong> (<code>${c.prefix}_d1</code> .. <code>${c.prefix}_d${Math.max(1, c.disks.length)}</code>), load it onto your Floppy Disk and Right-Click every matching ${c.colorCodeMicrochips ? 'color Microchip' : 'Microchip on the Stamp Map'}. Done — your Redstone Lamp animation starts playing immediately!</li>
  `;
}

/* ── Controls & Interaction Wiring ── */

function syncControlsFromState() {
  $('widthInput').value = String(state.width);
  $('heightInput').value = String(state.height);
  $('frameCountInput').value = String(state.frameCount);
  $('frameCountVal').textContent = String(state.frameCount);
  $('ticksInput').value = String(state.ticksPerFrame);
  $('ticksVal').textContent = `${state.ticksPerFrame}t · ${(20 / state.ticksPerFrame).toFixed(2)} FPS`;
  $('prefixInput').value = state.prefix;
  $('facingSelect').value = state.facing;
  $('colorCodeInput').checked = state.colorCodeMicrochips;
  $('maxDisksSelect').value = String(state.maxDisks);
  $('fitSelect').value = state.fit;
  $('ditherSelect').value = state.dither;
  $('thresholdInput').value = String(state.threshold);
  $('thresholdVal').textContent = String(state.threshold);
  $('contrastInput').value = String(state.contrast);
  $('contrastVal').textContent = String(state.contrast);
  $('invertInput').checked = state.invert;

  $('conversionPanel').hidden = !state.sourceRgbaFrames;
  $('sourceBadge').textContent = state.sourceMode === 'preset'
    ? 'Preset'
    : state.sourceMode === 'gif'
      ? 'GIF'
      : state.sourceMode === 'images'
        ? 'Images'
        : 'Edited';
  $('sourceInfo').textContent = state.sourceRgbaFrames
    ? `Source: ${state.sourceName} (${state.sourceRgbaFrames.length} raw frames)`
    : `Using "${state.sourceName}". Paint on the lamp wall anytime to customize.`;

  $('sizePresets').querySelectorAll('.chip').forEach((chip) => {
    const active = Number(chip.dataset.w) === state.width && Number(chip.dataset.h) === state.height;
    chip.classList.toggle('active', active);
  });
}

function setupCanvasPainting() {
  const canvas = $('lampCanvas');
  let painting = false;
  let paintValue = 1;

  const cellFromEvent = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((ev.clientX - rect.left) / rect.width) * state.width);
    const y = Math.floor(((ev.clientY - rect.top) / rect.height) * state.height);
    if (x < 0 || x >= state.width || y < 0 || y >= state.height) return null;
    return { x, y };
  };

  const applyPaint = (ev) => {
    const pos = cellFromEvent(ev);
    if (!pos) return;
    const frame = state.rawFrames[state.currentFrame];
    const idx = pos.y * state.width + pos.x;
    if (frame[idx] !== paintValue) {
      frame[idx] = paintValue;
      // Detach auto-reconversion so manual pixel edits persist
      state.sourceRgbaFrames = null;
      state.sourceMode = 'manual';
      $('conversionPanel').hidden = true;
      $('sourceBadge').textContent = 'Edited';
      rebuildAndRender();
    }
    $('canvasCoord').textContent = `Pixel (${pos.x + 1}, ${pos.y + 1}) — Frame ${state.currentFrame + 1}/${state.frameCount}`;
  };

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (ev) => {
    painting = true;
    paintValue = ev.button === 2 ? 0 : 1;
    state.playing = false;
    $('playBtn').textContent = 'Play';
    canvas.setPointerCapture(ev.pointerId);
    applyPaint(ev);
  });
  canvas.addEventListener('pointermove', (ev) => {
    const pos = cellFromEvent(ev);
    if (pos) {
      $('canvasCoord').textContent = `Pixel (${pos.x + 1}, ${pos.y + 1}) — Frame ${state.currentFrame + 1}/${state.frameCount}`;
    }
    if (painting) applyPaint(ev);
  });
  canvas.addEventListener('pointerup', () => { painting = false; });
  canvas.addEventListener('pointercancel', () => { painting = false; });
}

function setupStampHover() {
  const canvas = $('stampCanvas');
  canvas.addEventListener('pointermove', (ev) => {
    const c = state.compiled;
    if (!c) return;
    const rect = canvas.getBoundingClientRect();
    const drawCol = Math.floor(((ev.clientX - rect.left) / rect.width) * c.width);
    const row = Math.floor(((ev.clientY - rect.top) / rect.height) * c.height);
    if (drawCol < 0 || drawCol >= c.width || row < 0 || row >= c.height) return;
    const col = state.stampView === 'back' ? (c.width - 1 - drawCol) : drawCol;
    const dIdx = c.pixelDiskMap[row * c.width + col];
    const yFromBottom = c.height - row;
    if (dIdx === -1) {
      $('stampHoverInfo').textContent = `Col ${drawCol + 1}, Row ${yFromBottom} (from bottom) → Static OFF (leave empty)`;
    } else if (dIdx === -2) {
      $('stampHoverInfo').textContent = `Col ${drawCol + 1}, Row ${yFromBottom} (from bottom) → Static ON (Redstone Block)`;
    } else {
      const d = c.disks[dIdx];
      $('stampHoverInfo').textContent = `Col ${drawCol + 1}, Row ${yFromBottom} → Disk #${dIdx + 1} (${d.programName}) · ${d.chipColorLabel} · Pattern ${d.bitString}`;
    }
  });
}

function handleDownloadZip() {
  const c = state.compiled;
  if (!c) return;
  const entries = [
    { name: `${c.clock.programName}.snbt`, content: c.clock.snbt },
    ...c.disks.map((d) => ({ name: `${d.programName}.snbt`, content: d.snbt })),
    { name: 'INSTALL_README.txt', content: buildBundleReadme(c) },
  ];
  const bytes = buildZip(entries);
  downloadBlob(new Blob([bytes], { type: 'application/zip' }), `${c.prefix}_lbr_disks.zip`);
  showToast(`Downloaded ${c.disks.length + 1} Floppy Disk .snbt files (.zip)`);
}

function handleCopyBg2() {
  try {
    const bg2 = buildBg2Json(state.compiled);
    const payload = JSON.stringify({
      name: bg2.name,
      statePosArrayList: bg2.statePosArrayList,
      requiredItems: bg2.requiredItems,
    });
    copyText(payload, `Copied BG2 JSON (${bg2.dims.volume.toLocaleString()} cells)`);
  } catch (err) {
    showToast(err.message);
  }
}

function handleDownloadBg2() {
  try {
    const bg2 = buildBg2Json(state.compiled);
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

function init() {
  // Preset buttons
  const presetBox = $('presetButtons');
  PRESETS.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.textContent = p.name;
    btn.addEventListener('click', () => loadPreset(p.id));
    presetBox.appendChild(btn);
  });

  // Dropzone & file input
  const dropZone = $('dropZone');
  $('fileInput').addEventListener('change', (e) => {
    handleFiles(e.target.files);
    e.target.value = '';
  });
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
  });

  // Size presets & manual dimensions
  $('sizePresets').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const w = Number(chip.dataset.w);
    const h = Number(chip.dataset.h);
    if (state.sourceRgbaFrames) {
      state.width = w;
      state.height = h;
      reconvertSourceFrames();
    } else {
      resizeRawFrames(w, h);
    }
    syncControlsFromState();
    rebuildAndRender();
  });

  const onDimChange = () => {
    const w = Math.max(4, Math.min(48, Number($('widthInput').value) || 16));
    const h = Math.max(4, Math.min(48, Number($('heightInput').value) || 16));
    if (state.sourceRgbaFrames) {
      state.width = w;
      state.height = h;
      reconvertSourceFrames();
    } else {
      resizeRawFrames(w, h);
    }
    syncControlsFromState();
    rebuildAndRender();
  };
  $('widthInput').addEventListener('change', onDimChange);
  $('heightInput').addEventListener('change', onDimChange);

  $('frameCountInput').addEventListener('input', (e) => {
    adjustFrameCount(Number(e.target.value));
    syncControlsFromState();
    rebuildAndRender();
  });

  $('ticksInput').addEventListener('input', (e) => {
    state.ticksPerFrame = Number(e.target.value);
    syncControlsFromState();
    rebuildAndRender();
  });

  // Image conversion sliders
  const onConversionChange = () => {
    state.fit = $('fitSelect').value;
    state.dither = $('ditherSelect').value;
    state.threshold = Number($('thresholdInput').value);
    state.contrast = Number($('contrastInput').value);
    state.invert = $('invertInput').checked;
    $('thresholdVal').textContent = String(state.threshold);
    $('contrastVal').textContent = String(state.contrast);
    reconvertSourceFrames();
    rebuildAndRender();
  };
  ['fitSelect', 'ditherSelect', 'thresholdInput', 'contrastInput', 'invertInput'].forEach((id) => {
    $(id).addEventListener('input', onConversionChange);
    $(id).addEventListener('change', onConversionChange);
  });

  // LBR & BG2 settings
  $('maxDisksSelect').addEventListener('change', (e) => {
    state.maxDisks = Number(e.target.value);
    rebuildAndRender();
  });
  $('prefixInput').addEventListener('input', (e) => {
    state.prefix = sanitizePrefix(e.target.value);
    rebuildAndRender();
  });
  $('facingSelect').addEventListener('change', (e) => {
    state.facing = e.target.value;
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

  // Playback & frame editing buttons
  $('playBtn').addEventListener('click', () => {
    state.playing = !state.playing;
    $('playBtn').textContent = state.playing ? 'Pause' : 'Play';
  });
  $('prevFrameBtn').addEventListener('click', () => {
    state.playing = false;
    $('playBtn').textContent = 'Play';
    state.currentFrame = (state.currentFrame - 1 + state.frameCount) % state.frameCount;
    renderLampWall();
    updateFrameStripActive();
  });
  $('nextFrameBtn').addEventListener('click', () => {
    state.playing = false;
    $('playBtn').textContent = 'Play';
    state.currentFrame = (state.currentFrame + 1) % state.frameCount;
    renderLampWall();
    updateFrameStripActive();
  });

  $('invertFrameBtn').addEventListener('click', () => {
    const f = state.rawFrames[state.currentFrame];
    for (let i = 0; i < f.length; i++) f[i] = f[i] ? 0 : 1;
    state.sourceRgbaFrames = null;
    rebuildAndRender();
  });
  $('clearFrameBtn').addEventListener('click', () => {
    state.rawFrames[state.currentFrame].fill(0);
    state.sourceRgbaFrames = null;
    rebuildAndRender();
  });
  $('dupFrameBtn').addEventListener('click', () => {
    const nextIdx = (state.currentFrame + 1) % state.frameCount;
    state.rawFrames[nextIdx] = new Uint8Array(state.rawFrames[state.currentFrame]);
    state.currentFrame = nextIdx;
    state.sourceRgbaFrames = null;
    rebuildAndRender();
    showToast(`Copied to Frame ${nextIdx + 1}`);
  });

  // Stamp map view toggle & spotlight
  $('stampBackBtn').addEventListener('click', () => {
    state.stampView = 'back';
    $('stampBackBtn').classList.add('active');
    $('stampFrontBtn').classList.remove('active');
    renderStampMap();
  });
  $('stampFrontBtn').addEventListener('click', () => {
    state.stampView = 'front';
    $('stampFrontBtn').classList.add('active');
    $('stampBackBtn').classList.remove('active');
    renderStampMap();
  });
  $('spotlightSelect').addEventListener('change', (e) => {
    state.spotlightDisk = Number(e.target.value);
    renderStampMap();
  });

  // Exports
  $('downloadZipBtn').addEventListener('click', handleDownloadZip);
  $('downloadZipBtn2').addEventListener('click', handleDownloadZip);
  $('copyBg2Btn').addEventListener('click', handleCopyBg2);
  $('copyBg2Btn2').addEventListener('click', handleCopyBg2);
  $('downloadBg2Btn').addEventListener('click', handleDownloadBg2);

  $('copySnbtBtn').addEventListener('click', () => {
    const info = getSelectedCircuitObject();
    if (info) copyText(info.snbt, `Copied ${info.programName}.snbt`);
  });
  $('downloadSnbtBtn').addEventListener('click', () => {
    const info = getSelectedCircuitObject();
    if (info) {
      downloadBlob(new Blob([info.snbt], { type: 'text/plain;charset=utf-8' }), `${info.programName}.snbt`);
      showToast(`Downloaded ${info.programName}.snbt`);
    }
  });

  setupCanvasPainting();
  setupStampHover();
  loadPreset('heartbeat');

  // Animation playback loop (synced to Minecraft ticks: 1 tick = 50 ms)
  const tickLoop = (now) => {
    if (state.playing && state.effectiveFrames.length > 0) {
      const intervalMs = state.ticksPerFrame * 50;
      if (now - state.lastFrameTime >= intervalMs) {
        state.lastFrameTime = now;
        state.currentFrame = (state.currentFrame + 1) % state.frameCount;
        renderLampWall();
        updateFrameStripActive();
      }
    }
    requestAnimationFrame(tickLoop);
  };
  requestAnimationFrame(tickLoop);
}

init();
