/* Blackboard Studio — Monochrome Minecraft Map Art engine (Flat & 3D Staircase).
   Zero dependencies: exact MapColor shades, minimal-height valley staircasing,
   Building Gadgets 2 3D templates, Litematica (.litematic), and Vanilla Structure (.nbt). */
(function(root){
'use strict';

const SHADE_MULT = [180, 220, 255]; // LOW (y < north), NORMAL (y == north), HIGH (y > north)
const NORTH_BLOCK = { id: 'minecraft:cobblestone', name: 'Cobblestone (north edge)', base: 112 };
const SUPPORT_BLOCKS = {
    cobblestone: { id: 'minecraft:cobblestone', name: 'Cobblestone (support)', base: 112 },
    glass: { id: 'minecraft:glass', name: 'Glass (support)', base: 195 }
};

// Exact neutral Minecraft Java MapColor base values (R = G = B):
// SNOW=255, WOOL(Mushroom Stem)=199, METAL(Iron)=167, COLOR_LIGHT_GRAY=153,
// STONE=112, DEEPSLATE=100, COLOR_GRAY=76, COLOR_BLACK=25.
const PALETTES = {
    concrete: {
        name: 'Concrete · 4 tones',
        needsSupport: false,
        blocks: [
            { id: 'minecraft:white_concrete', name: 'White Concrete', base: 255 },
            { id: 'minecraft:light_gray_concrete', name: 'Light Gray Concrete', base: 153 },
            { id: 'minecraft:gray_concrete', name: 'Gray Concrete', base: 76 },
            { id: 'minecraft:black_concrete', name: 'Black Concrete', base: 25 }
        ]
    },
    wool: {
        name: 'Wool · 4 tones',
        needsSupport: false,
        blocks: [
            { id: 'minecraft:white_wool', name: 'White Wool', base: 255 },
            { id: 'minecraft:light_gray_wool', name: 'Light Gray Wool', base: 153 },
            { id: 'minecraft:gray_wool', name: 'Gray Wool', base: 76 },
            { id: 'minecraft:black_wool', name: 'Black Wool', base: 25 }
        ]
    },
    carpet: {
        name: 'Carpet · 4 tones',
        needsSupport: true,
        blocks: [
            { id: 'minecraft:white_carpet', name: 'White Carpet', base: 255 },
            { id: 'minecraft:light_gray_carpet', name: 'Light Gray Carpet', base: 153 },
            { id: 'minecraft:gray_carpet', name: 'Gray Carpet', base: 76 },
            { id: 'minecraft:black_carpet', name: 'Black Carpet', base: 25 }
        ]
    },
    snow_stone: {
        name: 'Snow + Stone + Concrete · 5 tones',
        needsSupport: false,
        blocks: [
            { id: 'minecraft:snow_block', name: 'Snow Block', base: 255 },
            { id: 'minecraft:light_gray_concrete', name: 'Light Gray Concrete', base: 153 },
            { id: 'minecraft:cobblestone', name: 'Cobblestone', base: 112 },
            { id: 'minecraft:gray_concrete', name: 'Gray Concrete', base: 76 },
            { id: 'minecraft:black_concrete', name: 'Black Concrete', base: 25 }
        ]
    },
    grayscale6: {
        name: 'Survival B&W · 6 tones',
        needsSupport: false,
        blocks: [
            { id: 'minecraft:snow_block', name: 'Snow Block', base: 255 },
            { id: 'minecraft:light_gray_concrete', name: 'Light Gray Concrete', base: 153 },
            { id: 'minecraft:cobblestone', name: 'Cobblestone', base: 112 },
            { id: 'minecraft:cobbled_deepslate', name: 'Cobbled Deepslate', base: 100 },
            { id: 'minecraft:gray_concrete', name: 'Gray Concrete', base: 76 },
            { id: 'minecraft:black_concrete', name: 'Black Concrete', base: 25 }
        ]
    },
    grayscale8: {
        name: 'Full Neutral B&W · 8 tones',
        needsSupport: false,
        blocks: [
            { id: 'minecraft:snow_block', name: 'Snow Block', base: 255 },
            { id: 'minecraft:mushroom_stem', name: 'Mushroom Stem', base: 199 },
            { id: 'minecraft:iron_block', name: 'Iron Block', base: 167 },
            { id: 'minecraft:light_gray_concrete', name: 'Light Gray Concrete', base: 153 },
            { id: 'minecraft:cobblestone', name: 'Cobblestone', base: 112 },
            { id: 'minecraft:cobbled_deepslate', name: 'Cobbled Deepslate', base: 100 },
            { id: 'minecraft:gray_concrete', name: 'Gray Concrete', base: 76 },
            { id: 'minecraft:black_concrete', name: 'Black Concrete', base: 25 }
        ]
    }
};

function shadeLuma(base, shade) {
    return Math.floor(base * SHADE_MULT[shade] / 255);
}

function toneEntries(paletteKey, layout, shading) {
    const palette = PALETTES[paletteKey] || PALETTES.concrete;
    const blocks = palette.blocks;
    const entries = [];
    if (shading === 'binary') {
        const last = blocks.length - 1;
        if (layout === 'staircase') {
            entries.push({ blockIdx: 0, shade: 2, delta: 1, luma: shadeLuma(blocks[0].base, 2) });
            entries.push({ blockIdx: 0, shade: 1, delta: 0, luma: shadeLuma(blocks[0].base, 1) });
            entries.push({ blockIdx: last, shade: 1, delta: 0, luma: shadeLuma(blocks[last].base, 1) });
            entries.push({ blockIdx: last, shade: 0, delta: -1, luma: shadeLuma(blocks[last].base, 0) });
        } else {
            entries.push({ blockIdx: 0, shade: 1, delta: 0, luma: shadeLuma(blocks[0].base, 1) });
            entries.push({ blockIdx: last, shade: 1, delta: 0, luma: shadeLuma(blocks[last].base, 1) });
        }
        return entries;
    }
    const shades = layout === 'staircase' ? [0, 1, 2] : [1];
    for (let bi = 0; bi < blocks.length; bi++) {
        for (const sh of shades) {
            entries.push({ blockIdx: bi, shade: sh, delta: sh - 1, luma: shadeLuma(blocks[bi].base, sh) });
        }
    }
    entries.sort((a, b) => a.luma - b.luma);
    return entries;
}

// Color ramp for elevation preview (deep slate -> teal -> cream -> amber).
function heightColor(y, maxY) {
    const t = maxY > 0 ? y / maxY : 0;
    let r, g, b;
    if (t < 0.33) {
        const u = t / 0.33;
        r = 24 + u * 22; g = 38 + u * 96; b = 68 + u * 72;
    } else if (t < 0.67) {
        const u = (t - 0.33) / 0.34;
        r = 46 + u * 165; g = 134 + u * 88; b = 140 - u * 45;
    } else {
        const u = (t - 0.67) / 0.33;
        r = 211 + u * 41; g = 222 - u * 90; b = 95 - u * 55;
    }
    return [Math.round(r), Math.round(g), Math.round(b)];
}

/**
 * Build a complete Minecraft Map Art block & heightmap solution.
 * In staircase mode, uses an exact per-column feasible height interval [lo, hi]
 * so every pixel's height step (y - yNorth) matches its previewed shade 100%
 * while keeping total Y height strictly <= mapMaxHeight and provably minimal.
 */
function build(gray, mask, w, h, s) {
    const paletteKey = PALETTES[s.mapPalette] ? s.mapPalette : 'concrete';
    const palette = PALETTES[paletteKey];
    const layout = s.mapLayout === 'staircase' ? 'staircase' : 'flat';
    const shading = s.mapShading === 'grayscale' ? 'grayscale' : 'binary';
    const dither = ['floyd', 'atkinson', 'bayer8', 'none'].includes(s.mapDither) ? s.mapDither : 'floyd';
    const ditherStrength = Math.max(0, Math.min(1, (Number.isFinite(s.mapDitherStrength) ? s.mapDitherStrength : 100) / 100));
    const maxH = layout === 'staircase' ? Math.max(2, Math.min(256, Math.round(s.mapMaxHeight || 32))) : 1;
    const total = w * h;
    const blocks = new Uint8Array(total);
    const shades = new Uint8Array(total);
    const heights = new Int16Array(total);
    const northHeights = new Int16Array(w);
    const entries = toneEntries(paletteKey, layout, shading);
    const bayer8 = root.BlackboardEngine?.BAYER8 || Array.from({ length: 64 }, (_, i) => i);

    const colLo = new Int16Array(w);
    const colHi = new Int16Array(w).fill(maxH - 1);
    const loGrid = layout === 'staircase' ? new Int16Array(total) : null;

    function pickEntry(target, canUp, canDown) {
        let best = null, bestErr = Infinity;
        for (let k = 0; k < entries.length; k++) {
            const e = entries[k];
            if ((e.delta === 1 && !canUp) || (e.delta === -1 && !canDown)) continue;
            const err = Math.abs(target - e.luma);
            if (err < bestErr) { bestErr = err; best = e; }
        }
        return best;
    }

    function pickBayer(target, x, z, canUp, canDown) {
        // Exact ordered dither between the two feasible tones bracketing `target`.
        let lower = null, upper = null;
        for (let k = 0; k < entries.length; k++) {
            const e = entries[k];
            if ((e.delta === 1 && !canUp) || (e.delta === -1 && !canDown)) continue;
            if (e.luma <= target) lower = e;
            if (e.luma >= target && !upper) upper = e;
        }
        if (!lower) return upper;
        if (!upper || lower === upper) return lower;
        const frac = (target - lower.luma) / (upper.luma - lower.luma);
        const raw = (bayer8[(z & 7) * 8 + (x & 7)] + 0.5) / 64;
        const thresh = 0.5 + (raw - 0.5) * ditherStrength;
        return frac > thresh ? upper : lower;
    }

    if (shading === 'binary') {
        const last = palette.blocks.length - 1;
        for (let z = 0; z < h; z++) {
            const row = z * w;
            for (let x = 0; x < w; x++) {
                const i = row + x;
                const isBlack = mask[i] ? 1 : 0;
                let bi, sh;
                if (layout === 'flat') {
                    bi = isBlack ? last : 0;
                    sh = 1;
                } else {
                    const canUp = colLo[x] + 1 < maxH;
                    const canDown = colHi[x] - 1 >= 0;
                    if (isBlack) {
                        bi = last;
                        sh = canDown ? 0 : 1;
                    } else {
                        bi = 0;
                        sh = canUp ? 2 : 1;
                    }
                    if (sh === 2) { colLo[x] = colLo[x] + 1; colHi[x] = maxH - 1; }
                    else if (sh === 0) { colLo[x] = 0; colHi[x] = colHi[x] - 1; }
                    loGrid[i] = colLo[x];
                }
                blocks[i] = bi;
                shades[i] = sh;
            }
        }
    } else {
        // Grayscale monochrome: map source into the 4–8 flat or 12–24 staircased shades.
        const errBuf = new Float32Array(total);
        for (let i = 0; i < total; i++) errBuf[i] = s.flipOutput ? 255 - gray[i] : gray[i];

        // Optional Auto-levels: stretch [2nd..98th] brightness percentile to the active palette's full B&W span.
        if (s.mapAutoLevels) {
            const hist = new Int32Array(256);
            for (let i = 0; i < total; i++) {
                const v = errBuf[i];
                hist[v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0]++;
            }
            const loTarget = Math.floor((total - 1) * 0.02), hiTarget = Math.floor((total - 1) * 0.98);
            let acc = 0, lo = 0, hi = 255;
            for (let b = 0; b < 256; b++) { acc += hist[b]; if (acc > loTarget) { lo = b; break; } }
            acc = 0;
            for (let b = 0; b < 256; b++) { acc += hist[b]; if (acc > hiTarget) { hi = b; break; } }
            if (hi - lo >= 12) {
                const minTone = entries[0].luma, maxTone = entries[entries.length - 1].luma;
                const scale = (maxTone - minTone) / (hi - lo);
                for (let i = 0; i < total; i++) {
                    errBuf[i] = Math.max(minTone, Math.min(maxTone, minTone + (errBuf[i] - lo) * scale));
                }
            }
        }

        // Optional Contour boost: subtly darkens fine structural edges so faces/silhouettes read sharply at 128x128.
        const lineBoost = Math.max(0, Math.min(100, Number(s.mapLineBoost) || 0)) / 100;
        if (lineBoost > 0 && root.BlackboardEngine?.gaussBlur) {
            const fine = root.BlackboardEngine.gaussBlur(errBuf, w, h, 0.6);
            const coarse = root.BlackboardEngine.gaussBlur(errBuf, w, h, 1.8);
            const gain = lineBoost * 1.6;
            for (let i = 0; i < total; i++) {
                const edge = coarse[i] - fine[i] - 5;
                if (edge > 0) errBuf[i] = Math.max(0, errBuf[i] - edge * gain);
            }
        }

        const useDiff = (dither === 'floyd' || dither === 'atkinson') && ditherStrength > 0;
        const kernel = dither === 'atkinson'
            ? [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]]
            : [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]];
        const serpentine = dither === 'floyd';

        for (let z = 0; z < h; z++) {
            const ltr = serpentine ? (z % 2 === 0) : true;
            const xStart = ltr ? 0 : w - 1;
            const xEnd = ltr ? w : -1;
            const xStep = ltr ? 1 : -1;
            const row = z * w;
            for (let x = xStart; x !== xEnd; x += xStep) {
                const i = row + x;
                const val = errBuf[i];
                const canUp = layout === 'staircase' && (colLo[x] + 1 < maxH);
                const canDown = layout === 'staircase' && (colHi[x] - 1 >= 0);
                const chosen = dither === 'bayer8'
                    ? pickBayer(val, x, z, canUp, canDown)
                    : pickEntry(val, canUp, canDown);
                blocks[i] = chosen.blockIdx;
                shades[i] = chosen.shade;
                if (layout === 'staircase') {
                    if (chosen.delta === 1) { colLo[x] = colLo[x] + 1; colHi[x] = maxH - 1; }
                    else if (chosen.delta === -1) { colLo[x] = 0; colHi[x] = colHi[x] - 1; }
                    loGrid[i] = colLo[x];
                }
                if (useDiff) {
                    const diff = Math.max(-85, Math.min(85, val - chosen.luma)) * ditherStrength;
                    for (let k = 0; k < kernel.length; k++) {
                        const nx = x + kernel[k][0] * xStep;
                        const nz = z + kernel[k][1];
                        if (nx >= 0 && nx < w && nz < h) errBuf[nz * w + nx] += diff * kernel[k][2];
                    }
                }
            }
        }
    }

    // Reconstruct exact minimal heights (staircase) or zero (flat).
    let maxBlockY = 0;
    if (layout === 'staircase') {
        for (let x = 0; x < w; x++) {
            let y = loGrid[(h - 1) * w + x];
            heights[(h - 1) * w + x] = y;
            if (y > maxBlockY) maxBlockY = y;
            for (let z = h - 1; z >= 0; z--) {
                const prevLo = z > 0 ? loGrid[(z - 1) * w + x] : 0;
                const delta = shades[z * w + x] - 1;
                const yPrev = delta === 0 ? y : delta === 1 ? prevLo : Math.max(prevLo, y + 1);
                if (z > 0) heights[(z - 1) * w + x] = yPrev;
                else northHeights[x] = yPrev;
                if (yPrev > maxBlockY) maxBlockY = yPrev;
                y = yPrev;
            }
        }
    }

    // Render exact Minecraft map colors + elevation heatmap + material counts.
    const rgba = new Uint8ClampedArray(total * 4);
    const heightRgba = new Uint8ClampedArray(total * 4);
    const blockCounts = new Int32Array(palette.blocks.length);
    for (let i = 0; i < total; i++) {
        const bi = blocks[i], sh = shades[i];
        blockCounts[bi]++;
        const luma = shadeLuma(palette.blocks[bi].base, sh);
        const o = i * 4;
        rgba[o] = rgba[o + 1] = rgba[o + 2] = luma;
        rgba[o + 3] = 255;
        const hc = heightColor(heights[i], maxBlockY);
        heightRgba[o] = hc[0]; heightRgba[o + 1] = hc[1]; heightRgba[o + 2] = hc[2]; heightRgba[o + 3] = 255;
    }

    const supportKey = SUPPORT_BLOCKS[s.mapSupport] ? s.mapSupport : 'none';
    const hasSupport = supportKey !== 'none';
    const structureHeight = maxBlockY + 1 + (hasSupport ? 1 : 0);
    const counts = [];
    for (let bi = 0; bi < palette.blocks.length; bi++) {
        if (blockCounts[bi] > 0) {
            counts.push({ id: palette.blocks[bi].id, name: palette.blocks[bi].name, base: palette.blocks[bi].base, count: blockCounts[bi] });
        }
    }
    // North support row + optional under-carpet support blocks.
    const extraCounts = new Map();
    const addExtra = (id, name, base, n) => {
        if (!n) return;
        const prev = extraCounts.get(id);
        if (prev) prev.count += n;
        else extraCounts.set(id, { id, name, base, count: n });
    };
    addExtra(NORTH_BLOCK.id, NORTH_BLOCK.name, NORTH_BLOCK.base, w);
    if (hasSupport) {
        const sb = SUPPORT_BLOCKS[supportKey];
        addExtra(sb.id, sb.name, sb.base, total);
    }
    for (const entry of extraCounts.values()) {
        const existing = counts.find(c => c.id === entry.id);
        if (existing) existing.count += entry.count;
        else counts.push(entry);
    }

    return {
        w, h,
        paletteKey,
        layout,
        shading,
        supportKey,
        blocks,
        shades,
        heights,
        northHeights,
        maxBlockY,
        structureHeight,
        totalBlocks: total + w + (hasSupport ? total : 0),
        rgba,
        heightRgba,
        counts
    };
}

function requiredItemKey(blockId) {
    const colon = blockId.indexOf(':');
    const ns = colon >= 0 ? blockId.slice(0, colon) : 'minecraft';
    return `${ns}:Reference{ResourceKey[minecraft:item / ${blockId}]=${blockId}}`;
}

/**
 * Safe cell budget for Building Gadgets 2 Template Manager paste.
 * BG2's 100k cap only applies to in-world Copy/Cut; Template Manager paste sends a packed
 * IntArrayTag (`statelist`, 4 bytes/cell, air included) over Minecraft's 2 MB COMPOUND_TAG
 * packet limit (2,097,152 bytes), so 500k cells (~2.00 MB + ~15 KB NBT overhead) fits cleanly.
 */
const BG2_MAX_PASTE_VOLUME = 500000;

/**
 * Compute minimum-count Building Gadgets 2 Template Manager paste-safe slices.
 * Evaluates continuous full-width Z-strips, full-depth X-strips, and 128-wide/deep
 * continuous bands (without artificial map-border cuts that create tiny leftover slivers),
 * picking the tiling with the fewest total pastes.
 */
function bg2Splits(mapData, maxVolume = BG2_MAX_PASTE_VOLUME) {
    const { w, h, heights, northHeights, supportKey } = mapData;
    const yShift = supportKey !== 'none' ? 1 : 0;

    function sliceZBand(x0, x1) {
        const sw = x1 - x0;
        const out = [];
        let zCur = 0;
        while (zCur < h) {
            const hasNorth = zCur === 0;
            let minY = Infinity, maxY = -Infinity;
            if (hasNorth) {
                for (let x = x0; x < x1; x++) {
                    const ny = northHeights[x] + yShift;
                    if (ny < minY) minY = ny;
                    if (ny > maxY) maxY = ny;
                }
            }
            let zEnd = zCur;
            while (zEnd < h) {
                const row = zEnd * w;
                let nextMinY = minY, nextMaxY = maxY;
                for (let x = x0; x < x1; x++) {
                    const bot = heights[row + x];
                    const top = bot + yShift;
                    if (bot < nextMinY) nextMinY = bot;
                    if (top > nextMaxY) nextMaxY = top;
                }
                const nextEnd = zEnd + 1;
                const nextDepth = (nextEnd - zCur) + (hasNorth ? 1 : 0);
                const nextHeight = nextMaxY - nextMinY + 1;
                if (nextEnd > zCur + 1 && sw * nextHeight * nextDepth > maxVolume) break;
                minY = nextMinY;
                maxY = nextMaxY;
                zEnd = nextEnd;
            }
            const height = maxY - minY + 1;
            const depth = (zEnd - zCur) + (hasNorth ? 1 : 0);
            out.push({
                x0, z0: zCur, x1, z1: zEnd,
                width: sw, height, depth,
                volume: sw * height * depth,
                offsetX: x0,
                offsetY: minY,
                offsetZ: hasNorth ? 0 : zCur + 1
            });
            zCur = zEnd;
        }
        return out;
    }

    function sliceXBand(z0, z1) {
        const hasNorth = z0 === 0;
        const depth = (z1 - z0) + (hasNorth ? 1 : 0);
        const out = [];
        let xCur = 0;
        while (xCur < w) {
            let minY = Infinity, maxY = -Infinity;
            let xEnd = xCur;
            while (xEnd < w) {
                let nextMinY = minY, nextMaxY = maxY;
                if (hasNorth) {
                    const ny = northHeights[xEnd] + yShift;
                    if (ny < nextMinY) nextMinY = ny;
                    if (ny > nextMaxY) nextMaxY = ny;
                }
                for (let z = z0; z < z1; z++) {
                    const bot = heights[z * w + xEnd];
                    const top = bot + yShift;
                    if (bot < nextMinY) nextMinY = bot;
                    if (top > nextMaxY) nextMaxY = top;
                }
                const nextEnd = xEnd + 1;
                const nextWidth = nextEnd - xCur;
                const nextHeight = nextMaxY - nextMinY + 1;
                if (nextEnd > xCur + 1 && nextWidth * nextHeight * depth > maxVolume) break;
                minY = nextMinY;
                maxY = nextMaxY;
                xEnd = nextEnd;
            }
            const width = xEnd - xCur;
            const height = maxY - minY + 1;
            out.push({
                x0: xCur, z0, x1: xEnd, z1,
                width, height, depth,
                volume: width * height * depth,
                offsetX: xCur,
                offsetY: minY,
                offsetZ: hasNorth ? 0 : z0 + 1
            });
            xCur = xEnd;
        }
        return out;
    }

    const candidates = [sliceZBand(0, w), sliceXBand(0, h)];
    if (w > 128) {
        const colZ = [];
        for (let x0 = 0; x0 < w; x0 += 128) colZ.push(...sliceZBand(x0, Math.min(w, x0 + 128)));
        candidates.push(colZ);
    }
    if (h > 128) {
        const rowX = [];
        for (let z0 = 0; z0 < h; z0 += 128) rowX.push(...sliceXBand(z0, Math.min(h, z0 + 128)));
        candidates.push(rowX);
    }

    let best = candidates[0];
    let bestAllFit = best.every(sl => sl.volume <= maxVolume);
    for (let i = 1; i < candidates.length; i++) {
        const cand = candidates[i];
        const allFit = cand.every(sl => sl.volume <= maxVolume);
        if ((allFit && !bestAllFit) || (allFit === bestAllFit && cand.length < best.length)) {
            best = cand;
            bestAllFit = allFit;
        }
    }

    const multiPart = best.length > 1;
    return best.map((sl, idx) => ({
        ...sl,
        mx: Math.floor(sl.x0 / 128),
        mz: Math.floor(sl.z0 / 128),
        part: idx + 1,
        total: best.length,
        multiPart,
        label: multiPart ? `Part ${idx + 1} of ${best.length}` : 'Whole build'
    }));
}

/**
 * Build a Building Gadgets 2 Template Manager JSON for flat OR 3D staircased map art.
 * Uses Minecraft's exact BlockPos.betweenClosedStream / Cursor3D iteration order:
 *   for z = 0..D-1, for y = 0..H-1, for x = 0..W-1.
 */
function buildingGadgets(mapData, s, slice) {
    const { w, h, blocks, heights, northHeights, paletteKey, supportKey } = mapData;
    const palette = PALETTES[paletteKey] || PALETTES.concrete;
    const yShift = supportKey !== 'none' ? 1 : 0;
    const supportId = SUPPORT_BLOCKS[supportKey]?.id || null;

    const x0 = slice ? slice.x0 : 0;
    const x1 = slice ? slice.x1 : w;
    const z0 = slice ? slice.z0 : 0;
    const z1 = slice ? slice.z1 : h;
    const hasNorthRow = z0 === 0;
    const sw = x1 - x0;
    const sd = (z1 - z0) + (hasNorthRow ? 1 : 0);

    // Find exact tight vertical bounds [minY, maxY] for this slice.
    let minY = Infinity, maxY = -Infinity;
    for (let z = z0; z < z1; z++) {
        const row = z * w;
        for (let x = x0; x < x1; x++) {
            const bot = heights[row + x];
            const top = bot + yShift;
            if (bot < minY) minY = bot;
            if (top > maxY) maxY = top;
        }
    }
    if (hasNorthRow) {
        for (let x = x0; x < x1; x++) {
            const ny = northHeights[x] + yShift;
            if (ny < minY) minY = ny;
            if (ny > maxY) maxY = ny;
        }
    }
    const sh = maxY - minY + 1;
    const volume = sw * sh * sd;
    if (volume > 2500000) {
        throw Error(`This 3D bounding box (${sw}×${sh}×${sd} = ${volume.toLocaleString()} cells) is too large for a single Building Gadgets template. Pick a section or lower Max height.`);
    }

    // Build palette map and statelist in exact Cursor3D order: z outer, y middle, x inner.
    const stateList = new Int32Array(volume);
    const idToIdx = new Map();
    const blockStateMap = [];
    const itemCounts = new Map();
    const stateIdx = (id) => {
        let idx = idToIdx.get(id);
        if (idx === undefined) {
            idx = blockStateMap.length;
            idToIdx.set(id, idx);
            blockStateMap.push(id);
        }
        return idx;
    };
    const countItem = (id) => itemCounts.set(id, (itemCounts.get(id) || 0) + 1);

    // Determine whether air is needed (any cell without a block).
    const placedBlocks = (x1 - x0) * (z1 - z0) * (yShift ? 2 : 1) + (hasNorthRow ? sw : 0);
    if (placedBlocks < volume) stateIdx('minecraft:air'); // index 0 = air (array is already zero-filled)

    const setCell = (lx, ly, lz, id) => {
        const idx = (lz * sh + ly) * sw + lx;
        stateList[idx] = stateIdx(id);
        countItem(id);
    };

    if (hasNorthRow) {
        for (let x = x0; x < x1; x++) {
            setCell(x - x0, northHeights[x] + yShift - minY, 0, NORTH_BLOCK.id);
        }
    }
    for (let z = z0; z < z1; z++) {
        const lz = (z - z0) + (hasNorthRow ? 1 : 0);
        const row = z * w;
        for (let x = x0; x < x1; x++) {
            const i = row + x;
            const ly = heights[i] + yShift - minY;
            setCell(x - x0, ly, lz, palette.blocks[blocks[i]].id);
            if (supportId) setCell(x - x0, ly - 1, lz, supportId);
        }
    }

    const bsmStr = blockStateMap.map(id => `{Name:"${id}"}`).join(',');
    const statePosArrayList = `{blockstatemap:[${bsmStr}],endpos:{X:${sw - 1},Y:${sh - 1},Z:${sd - 1}},startpos:{X:0,Y:0,Z:0},statelist:[I;${stateList.join(',')}]}`;
    const requiredItems = {};
    for (const [id, count] of itemCounts.entries()) {
        requiredItems[requiredItemKey(id)] = count;
    }
    const baseName = (s.planName || 'map-art').replace(/[^\w.-]+/g, '-').slice(0, 60) || 'map-art';
    const suffix = slice ? `-${slice.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '';
    return {
        name: `${baseName}-${sw}x${sh}x${sd}${suffix}`,
        statePosArrayList,
        requiredItems
    };
}

/* ── Minimal big-endian Minecraft NBT writer (zero dependencies) ── */
const textEncoder = new TextEncoder();
class NBTWriter {
    constructor(initial = 4096) {
        this.buf = new Uint8Array(initial);
        this.view = new DataView(this.buf.buffer);
        this.pos = 0;
    }
    ensure(n) {
        if (this.pos + n <= this.buf.length) return;
        let next = this.buf.length;
        while (next < this.pos + n) next *= 2;
        const bigger = new Uint8Array(next);
        bigger.set(this.buf.subarray(0, this.pos));
        this.buf = bigger;
        this.view = new DataView(this.buf.buffer);
    }
    u8(v) { this.ensure(1); this.buf[this.pos++] = v & 0xff; }
    i16(v) { this.ensure(2); this.view.setInt16(this.pos, v, false); this.pos += 2; }
    i32(v) { this.ensure(4); this.view.setInt32(this.pos, v, false); this.pos += 4; }
    i64(v) { this.ensure(8); this.view.setBigInt64(this.pos, BigInt(v), false); this.pos += 8; }
    str(s) {
        const bytes = textEncoder.encode(s);
        this.i16(bytes.length);
        this.ensure(bytes.length);
        this.buf.set(bytes, this.pos);
        this.pos += bytes.length;
    }
    tagHeader(type, name) { this.u8(type); this.str(name); }
    intTag(name, v) { this.tagHeader(3, name); this.i32(v); }
    longTag(name, v) { this.tagHeader(4, name); this.i64(v); }
    stringTag(name, v) { this.tagHeader(8, name); this.str(v); }
    beginCompound(name) { this.tagHeader(10, name); }
    endCompound() { this.u8(0); }
    beginList(name, elemType, len) { this.tagHeader(9, name); this.u8(elemType); this.i32(len); }
    longArrayTag(name, bigIntArr) {
        this.tagHeader(12, name);
        this.i32(bigIntArr.length);
        this.ensure(bigIntArr.length * 8);
        for (let i = 0; i < bigIntArr.length; i++) {
            this.view.setBigInt64(this.pos, bigIntArr[i], false);
            this.pos += 8;
        }
    }
    bytes() { return this.buf.slice(0, this.pos); }
}

/**
 * Build uncompressed Minecraft Vanilla Structure NBT (.nbt).
 * Compatible with Structure Blocks, Create Schematicannon, WorldEdit, and Litematica.
 */
function nbtStructure(mapData) {
    const { w, h, blocks, heights, northHeights, paletteKey, supportKey, structureHeight } = mapData;
    const palette = PALETTES[paletteKey] || PALETTES.concrete;
    const yShift = supportKey !== 'none' ? 1 : 0;
    const supportId = SUPPORT_BLOCKS[supportKey]?.id || null;
    const depth = h + 1;

    const idToIdx = new Map();
    const usedIds = [];
    const pid = (id) => {
        let idx = idToIdx.get(id);
        if (idx === undefined) { idx = usedIds.length; idToIdx.set(id, idx); usedIds.push(id); }
        return idx;
    };
    const placements = [];
    for (let x = 0; x < w; x++) {
        placements.push([x, northHeights[x] + yShift, 0, pid(NORTH_BLOCK.id)]);
    }
    for (let z = 0; z < h; z++) {
        const row = z * w;
        for (let x = 0; x < w; x++) {
            const i = row + x;
            const y = heights[i] + yShift;
            placements.push([x, y, z + 1, pid(palette.blocks[blocks[i]].id)]);
            if (supportId) placements.push([x, y - 1, z + 1, pid(supportId)]);
        }
    }

    const nbt = new NBTWriter(Math.max(4096, placements.length * 40));
    nbt.beginCompound('');
    nbt.intTag('DataVersion', 3953);
    nbt.beginList('size', 3, 3);
    nbt.i32(w); nbt.i32(structureHeight); nbt.i32(depth);
    nbt.beginList('palette', 10, usedIds.length);
    for (const id of usedIds) {
        nbt.stringTag('Name', id);
        nbt.endCompound();
    }
    nbt.beginList('blocks', 10, placements.length);
    for (let k = 0; k < placements.length; k++) {
        const p = placements[k];
        nbt.beginList('pos', 3, 3);
        nbt.i32(p[0]); nbt.i32(p[1]); nbt.i32(p[2]);
        nbt.intTag('state', p[3]);
        nbt.endCompound();
    }
    nbt.beginList('entities', 10, 0);
    nbt.endCompound();
    return nbt.bytes();
}

/**
 * Build uncompressed Litematica v6 schematic NBT (.litematic).
 * Uses Litematica's exact (y * sizeZ + z) * sizeX + x index order and TightLongBackedIntArray bit packing.
 */
function litematic(mapData, s) {
    const { w, h, blocks, heights, northHeights, paletteKey, supportKey, structureHeight } = mapData;
    const palette = PALETTES[paletteKey] || PALETTES.concrete;
    const yShift = supportKey !== 'none' ? 1 : 0;
    const supportId = SUPPORT_BLOCKS[supportKey]?.id || null;
    const depth = h + 1;
    const volume = w * structureHeight * depth;

    const idToIdx = new Map([['minecraft:air', 0]]);
    const usedIds = ['minecraft:air'];
    const pid = (id) => {
        let idx = idToIdx.get(id);
        if (idx === undefined) { idx = usedIds.length; idToIdx.set(id, idx); usedIds.push(id); }
        return idx;
    };

    // Collect palette IDs first so we know exact bitsPerEntry before packing longs.
    pid(NORTH_BLOCK.id);
    if (supportId) pid(supportId);
    for (let i = 0; i < blocks.length; i++) pid(palette.blocks[blocks[i]].id);

    const bitsPerEntry = Math.max(2, Math.ceil(Math.log2(usedIds.length)));
    const longCount = Math.ceil((volume * bitsPerEntry) / 64);
    const longs = new BigInt64Array(longCount);
    const mask = (1n << BigInt(bitsPerEntry)) - 1n;
    const bitsBig = BigInt(bitsPerEntry);
    const sizeLayer = BigInt(w * depth);
    const wBig = BigInt(w);

    function setAt(x, y, z, val) {
        const index = BigInt(y) * sizeLayer + BigInt(z) * wBig + BigInt(x);
        const startOffset = index * bitsBig;
        const startArr = Number(startOffset >> 6n);
        const endArr = Number(((index + 1n) * bitsBig - 1n) >> 6n);
        const bitOff = startOffset & 63n;
        const v = BigInt(val) & mask;
        longs[startArr] = (longs[startArr] & ~(mask << bitOff)) | (v << bitOff);
        if (startArr !== endArr) {
            const endOff = 64n - bitOff;
            const rem = bitsBig - endOff;
            longs[endArr] = (longs[endArr] & ~((1n << rem) - 1n)) | (v >> endOff);
        }
    }

    let totalBlocks = 0;
    const northIdx = pid(NORTH_BLOCK.id);
    const supportIdx = supportId ? pid(supportId) : 0;
    for (let x = 0; x < w; x++) {
        setAt(x, northHeights[x] + yShift, 0, northIdx);
        totalBlocks++;
    }
    for (let z = 0; z < h; z++) {
        const row = z * w;
        for (let x = 0; x < w; x++) {
            const i = row + x;
            const y = heights[i] + yShift;
            setAt(x, y, z + 1, pid(palette.blocks[blocks[i]].id));
            totalBlocks++;
            if (supportId) {
                setAt(x, y - 1, z + 1, supportIdx);
                totalBlocks++;
            }
        }
    }

    const name = (s?.planName || 'map-art').slice(0, 80) || 'map-art';
    const now = BigInt(Date.now());
    const nbt = new NBTWriter(Math.max(4096, longCount * 8 + 1024));
    nbt.beginCompound('');
    nbt.intTag('MinecraftDataVersion', 3953);
    nbt.intTag('Version', 6);
    nbt.intTag('SubVersion', 1);

    nbt.beginCompound('Metadata');
    nbt.stringTag('Author', 'Blackboard Studio');
    nbt.stringTag('Description', `Monochrome ${mapData.layout} map art (${w}x${h}, ${structureHeight} blocks tall)`);
    nbt.beginCompound('EnclosingSize');
    nbt.intTag('x', w); nbt.intTag('y', structureHeight); nbt.intTag('z', depth);
    nbt.endCompound();
    nbt.stringTag('Name', name);
    nbt.intTag('RegionCount', 1);
    nbt.longTag('TimeCreated', now);
    nbt.longTag('TimeModified', now);
    nbt.intTag('TotalBlocks', totalBlocks);
    nbt.intTag('TotalVolume', volume);
    nbt.endCompound();

    nbt.beginCompound('Regions');
    nbt.beginCompound(name);
    nbt.beginCompound('Position');
    nbt.intTag('x', 0); nbt.intTag('y', 0); nbt.intTag('z', 0);
    nbt.endCompound();
    nbt.beginCompound('Size');
    nbt.intTag('x', w); nbt.intTag('y', structureHeight); nbt.intTag('z', depth);
    nbt.endCompound();
    nbt.beginList('BlockStatePalette', 10, usedIds.length);
    for (const id of usedIds) {
        nbt.stringTag('Name', id);
        nbt.endCompound();
    }
    nbt.longArrayTag('BlockStates', longs);
    nbt.beginList('Entities', 10, 0);
    nbt.beginList('TileEntities', 10, 0);
    nbt.beginList('PendingBlockTicks', 10, 0);
    nbt.beginList('PendingFluidTicks', 10, 0);
    nbt.endCompound();
    nbt.endCompound();

    nbt.endCompound();
    return nbt.bytes();
}

async function gzip(bytes) {
    if (typeof CompressionStream === 'undefined') {
        throw Error('Gzip compression is unavailable in this browser.');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

function formatStacks(n) {
    const shulkers = Math.floor(n / 1728);
    const remAfterShulker = n % 1728;
    const stacks = Math.floor(remAfterShulker / 64);
    const items = remAfterShulker % 64;
    const parts = [];
    if (shulkers) parts.push(`${shulkers} shulker${shulkers === 1 ? '' : 's'}`);
    if (stacks) parts.push(`${stacks} stack${stacks === 1 ? '' : 's'}`);
    if (items || !parts.length) parts.push(`${items} block${items === 1 ? '' : 's'}`);
    return parts.join(' + ');
}

function materialText(mapData, s) {
    const mapsX = Math.ceil(mapData.w / 128), mapsZ = Math.ceil(mapData.h / 128);
    const lines = [
        `${s?.planName || 'map-art'} — ${mapsX}×${mapsZ} map art (${mapData.w}×${mapData.h} px)`,
        `Layout: ${mapData.layout === 'staircase' ? `Staircase (${mapData.structureHeight} blocks tall)` : `Flat (${mapData.structureHeight} block${mapData.structureHeight === 1 ? '' : 's'} tall)`}`,
        `Dimensions (W×H×D incl. north edge): ${mapData.w} × ${mapData.structureHeight} × ${mapData.h + 1}`,
        `Total blocks: ${mapData.totalBlocks.toLocaleString()}`,
        ''
    ];
    for (const c of mapData.counts) {
        lines.push(`- ${c.name} (${c.id}): ${c.count.toLocaleString()} (${formatStacks(c.count)})`);
    }
    return lines.join('\n');
}

const CRC32_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        t[i] = c >>> 0;
    }
    return t;
})();

function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC32_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}

async function deflateRaw(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch {
        return null;
    }
}

/**
 * Minimal PKZIP 2.0 archive builder (zero dependencies).
 * Uses raw DEFLATE when CompressionStream('deflate-raw') is available and shrinks the file,
 * falling back to STORE (method 0) otherwise.
 */
async function zipFiles(entries) {
    const now = new Date();
    const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

    const prepared = [];
    let localTotal = 0;
    let centralTotal = 0;
    for (const entry of entries) {
        const nameBytes = textEncoder.encode(entry.name);
        const raw = typeof entry.data === 'string' ? textEncoder.encode(entry.data) : entry.data;
        const crc = crc32(raw);
        const deflated = raw.length > 64 ? await deflateRaw(raw) : null;
        const useDeflate = deflated && deflated.length < raw.length;
        const payload = useDeflate ? deflated : raw;
        const method = useDeflate ? 8 : 0;
        const offset = localTotal;
        localTotal += 30 + nameBytes.length + payload.length;
        centralTotal += 46 + nameBytes.length;
        prepared.push({ nameBytes, rawLen: raw.length, payload, method, crc, offset });
    }

    const out = new Uint8Array(localTotal + centralTotal + 22);
    const view = new DataView(out.buffer);
    let pos = 0;

    for (const f of prepared) {
        view.setUint32(pos, 0x04034b50, true); pos += 4;
        view.setUint16(pos, 20, true); pos += 2; // version needed
        view.setUint16(pos, 0x0800, true); pos += 2; // UTF-8 filename flag
        view.setUint16(pos, f.method, true); pos += 2;
        view.setUint16(pos, dosTime, true); pos += 2;
        view.setUint16(pos, dosDate, true); pos += 2;
        view.setUint32(pos, f.crc, true); pos += 4;
        view.setUint32(pos, f.payload.length, true); pos += 4;
        view.setUint32(pos, f.rawLen, true); pos += 4;
        view.setUint16(pos, f.nameBytes.length, true); pos += 2;
        view.setUint16(pos, 0, true); pos += 2; // extra length
        out.set(f.nameBytes, pos); pos += f.nameBytes.length;
        out.set(f.payload, pos); pos += f.payload.length;
    }

    const centralOffset = pos;
    for (const f of prepared) {
        view.setUint32(pos, 0x02014b50, true); pos += 4;
        view.setUint16(pos, 20, true); pos += 2; // version made by
        view.setUint16(pos, 20, true); pos += 2; // version needed
        view.setUint16(pos, 0x0800, true); pos += 2; // UTF-8 filename flag
        view.setUint16(pos, f.method, true); pos += 2;
        view.setUint16(pos, dosTime, true); pos += 2;
        view.setUint16(pos, dosDate, true); pos += 2;
        view.setUint32(pos, f.crc, true); pos += 4;
        view.setUint32(pos, f.payload.length, true); pos += 4;
        view.setUint32(pos, f.rawLen, true); pos += 4;
        view.setUint16(pos, f.nameBytes.length, true); pos += 2;
        view.setUint16(pos, 0, true); pos += 2; // extra
        view.setUint16(pos, 0, true); pos += 2; // comment
        view.setUint16(pos, 0, true); pos += 2; // disk
        view.setUint16(pos, 0, true); pos += 2; // internal attrs
        view.setUint32(pos, 0, true); pos += 4; // external attrs
        view.setUint32(pos, f.offset, true); pos += 4;
        out.set(f.nameBytes, pos); pos += f.nameBytes.length;
    }

    view.setUint32(pos, 0x06054b50, true); pos += 4;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, prepared.length, true); pos += 2;
    view.setUint16(pos, prepared.length, true); pos += 2;
    view.setUint32(pos, centralTotal, true); pos += 4;
    view.setUint32(pos, centralOffset, true); pos += 4;
    view.setUint16(pos, 0, true); pos += 2;
    return out;
}

async function buildingGadgetsZip(mapData, s, slices) {
    const parts = (slices && slices.length) ? slices : bg2Splits(mapData, BG2_MAX_PASTE_VOLUME);
    const pad = String(parts.length).length < 2 ? 2 : String(parts.length).length;
    const entries = [];
    const guide = [
        'Building Gadgets 2 — Paste Guide',
        '================================',
        `Parts: ${parts.length} (packed under Minecraft’s 2 MB NBT paste packet limit)`,
        'Paste each JSON file into the Template Manager, then paste relative to your build origin (X:0, Y:0, Z:0):',
        ''
    ];
    for (let i = 0; i < parts.length; i++) {
        const sl = parts[i];
        const num = String(i + 1).padStart(pad, '0');
        const fname = `${num}-part-${i + 1}_X${sl.offsetX}_Y${sl.offsetY}_Z${sl.offsetZ}.json`;
        const json = JSON.stringify(buildingGadgets(mapData, s, sl));
        entries.push({ name: fname, data: json });
        guide.push(`${fname}  ->  ${sl.width}×${sl.height}×${sl.depth} (${sl.volume.toLocaleString()} cells)  @ X:${sl.offsetX}, Y:${sl.offsetY}, Z:${sl.offsetZ}`);
    }
    guide.push('', 'Materials', '---------', materialText(mapData, s));
    entries.unshift({ name: '00-paste-guide.txt', data: guide.join('\n') + '\n' });
    return zipFiles(entries);
}

const api = { PALETTES, SHADE_MULT, NORTH_BLOCK, SUPPORT_BLOCKS, BG2_MAX_PASTE_VOLUME, shadeLuma, toneEntries, build, bg2Splits, buildingGadgets, buildingGadgetsZip, zipFiles, nbtStructure, litematic, gzip, formatStacks, materialText };
root.BlackboardMapArt = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
