const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const E = require('../src/engine.js');
const M = require('../src/mapart.js');

// Independent big-endian Minecraft NBT binary reader for verifying .nbt and .litematic outputs.
function parseNBT(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const dec = new TextDecoder();
    let pos = 0;
    const u8 = () => view.getUint8(pos++);
    const i16 = () => { const v = view.getInt16(pos, false); pos += 2; return v; };
    const i32 = () => { const v = view.getInt32(pos, false); pos += 4; return v; };
    const i64 = () => { const v = view.getBigInt64(pos, false); pos += 8; return v; };
    const str = () => { const len = i16(); const s = dec.decode(bytes.subarray(pos, pos + len)); pos += len; return s; };
    function readPayload(type) {
        if (type === 1) return view.getInt8(pos++);
        if (type === 2) return i16();
        if (type === 3) return i32();
        if (type === 4) return i64();
        if (type === 8) return str();
        if (type === 9) {
            const elem = u8(), len = i32(), arr = [];
            for (let i = 0; i < len; i++) arr.push(readPayload(elem));
            return arr;
        }
        if (type === 10) {
            const obj = {};
            while (true) {
                const t = u8();
                if (t === 0) break;
                const name = str();
                obj[name] = readPayload(t);
            }
            return obj;
        }
        if (type === 11) { const len = i32(), a = new Int32Array(len); for (let i = 0; i < len; i++) a[i] = i32(); return a; }
        if (type === 12) { const len = i32(), a = new BigInt64Array(len); for (let i = 0; i < len; i++) a[i] = i64(); return a; }
        throw Error('Unsupported NBT tag type ' + type);
    }
    assert.equal(u8(), 10, 'root tag must be TAG_Compound');
    const rootName = str();
    const root = readPayload(10);
    assert.equal(pos, bytes.length, 'must consume entire NBT stream');
    return { rootName, root };
}

// Independent Building Gadgets 2 SNBT statePosArrayList parser in exact Minecraft Cursor3D order.
function parseBG2(template) {
    const snbt = template.statePosArrayList;
    const bsmMatch = snbt.match(/blockstatemap:\[([^\]]+)\]/);
    const endMatch = snbt.match(/endpos:\{X:(-?\d+),Y:(-?\d+),Z:(-?\d+)\}/);
    const startMatch = snbt.match(/startpos:\{X:(-?\d+),Y:(-?\d+),Z:(-?\d+)\}/);
    const listMatch = snbt.match(/statelist:\[I;([^\]]+)\]/);
    assert.ok(bsmMatch && endMatch && startMatch && listMatch, 'valid BG2 SNBT');
    const palette = [...bsmMatch[1].matchAll(/Name:"([^"]+)"/g)].map(m => m[1]);
    const start = { x: +startMatch[1], y: +startMatch[2], z: +startMatch[3] };
    const end = { x: +endMatch[1], y: +endMatch[2], z: +endMatch[3] };
    const statelist = listMatch[1].split(',').map(Number);
    const W = end.x - start.x + 1, H = end.y - start.y + 1, D = end.z - start.z + 1;
    assert.equal(statelist.length, W * H * D, 'statelist length must equal W*H*D');
    const blocks = new Map();
    let index = 0;
    for (let z = start.z; z <= end.z; z++) {
        for (let y = start.y; y <= end.y; y++) {
            for (let x = start.x; x <= end.x; x++) {
                const name = palette[statelist[index++]];
                if (name !== 'minecraft:air') blocks.set(`${x},${y},${z}`, name);
            }
        }
    }
    return { W, H, D, palette, blocks };
}

// Verify that every pixel's rendered Minecraft shade (from y vs yNorth) matches map.shades 100%.
function assertExactMinecraftShades(map, maxH) {
    const { w, h, shades, heights, northHeights, maxBlockY } = map;
    assert.ok(maxBlockY < maxH, `maxBlockY ${maxBlockY} must be < ${maxH}`);
    for (let x = 0; x < w; x++) {
        assert.ok(northHeights[x] >= 0 && northHeights[x] < maxH, `northHeight[${x}] out of range`);
        for (let z = 0; z < h; z++) {
            const y = heights[z * w + x];
            const yPrev = z === 0 ? northHeights[x] : heights[(z - 1) * w + x];
            assert.ok(y >= 0 && y < maxH, `height (${x},${z})=${y} out of range`);
            const actualShade = y > yPrev ? 2 : y < yPrev ? 0 : 1;
            assert.equal(actualShade, shades[z * w + x], `shade mismatch at (${x},${z}): y=${y}, yPrev=${yPrev}`);
        }
    }
}

function makeScene(w, h) {
    const g = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const grad = (x / (w - 1)) * 255;
            const wave = Math.sin(y / 11) * 40 + Math.cos(x / 17) * 30;
            g[y * w + x] = Math.max(0, Math.min(255, grad + wave));
        }
    }
    return g;
}

test('staircase valley solver reproduces 100% exact Minecraft shades within maxHeight for all modes', () => {
    const w = 64, h = 64, gray = makeScene(w, h);
    const mask = E.process(gray, w, h, E.settings({ preset: 'floyd' }));
    for (const mapLayout of ['flat', 'staircase']) {
        for (const mapShading of ['binary', 'grayscale']) {
            for (const mapDither of ['floyd', 'atkinson', 'bayer8', 'none']) {
                if (mapShading === 'binary' && mapDither !== 'floyd') continue;
                for (const mapPalette of Object.keys(M.PALETTES)) {
                    for (const mapMaxHeight of (mapLayout === 'staircase' ? [4, 16, 32] : [1])) {
                        const s = E.settings({ mode: 'mapart', mapLayout, mapShading, mapDither, mapPalette, mapMaxHeight });
                        const map = M.build(gray, mask, w, h, s);
                        assertExactMinecraftShades(map, mapLayout === 'staircase' ? mapMaxHeight : 1);
                        assert.equal(map.rgba.length, w * h * 4);
                        assert.equal(map.heightRgba.length, w * h * 4);
                    }
                }
            }
        }
    }
});

test('grayscale flat and staircase preserve tone accuracy on flat grey ramps', () => {
    const w = 128, h = 128;
    for (const [layout, palette] of [['flat', 'concrete'], ['staircase', 'concrete'], ['staircase', 'snow_stone']]) {
        for (const level of [40, 100, 160, 210]) {
            const flat = new Float32Array(w * h).fill(level);
            const s = E.settings({ mode: 'mapart', mapLayout: layout, mapShading: 'grayscale', mapPalette: palette, mapDither: 'floyd', mapMaxHeight: 32 });
            const map = M.build(flat, null, w, h, s);
            assertExactMinecraftShades(map, layout === 'staircase' ? 32 : 1);
            let sum = 0;
            for (let i = 0; i < w * h; i++) sum += map.rgba[i * 4];
            const mean = sum / (w * h);
            assert.ok(Math.abs(mean - level) <= 6, `${layout}/${palette} level ${level}: got mean ${mean.toFixed(1)}`);
        }
    }
});

test('Building Gadgets 2 3D export places every block, north row, and carpet support accurately', () => {
    const w = 32, h = 32, gray = makeScene(w, h);
    for (const [layout, palette, support] of [
        ['flat', 'concrete', 'none'],
        ['staircase', 'concrete', 'none'],
        ['staircase', 'carpet', 'cobblestone']
    ]) {
        const s = E.settings({ mode: 'mapart', mapLayout: layout, mapShading: 'grayscale', mapPalette: palette, mapSupport: support, mapMaxHeight: 16 });
        const map = M.build(gray, null, w, h, s);
        const bg2 = M.buildingGadgets(map, s);
        const parsed = parseBG2(bg2);
        assert.equal(parsed.W, w);
        assert.equal(parsed.H, map.structureHeight);
        assert.equal(parsed.D, h + 1);
        const yShift = support !== 'none' ? 1 : 0;
        const pal = M.PALETTES[palette];
        // Verify north reference row at z = 0.
        for (let x = 0; x < w; x++) {
            assert.equal(parsed.blocks.get(`${x},${map.northHeights[x] + yShift},0`), M.NORTH_BLOCK.id);
        }
        // Verify every map pixel and optional support block underneath.
        for (let z = 0; z < h; z++) {
            for (let x = 0; x < w; x++) {
                const i = z * w + x;
                const y = map.heights[i] + yShift;
                assert.equal(parsed.blocks.get(`${x},${y},${z + 1}`), pal.blocks[map.blocks[i]].id);
                if (yShift) assert.equal(parsed.blocks.get(`${x},${y - 1},${z + 1}`), M.SUPPORT_BLOCKS[support].id);
            }
        }
        assert.equal(parsed.blocks.size, map.totalBlocks);
        const reqTotal = Object.values(bg2.requiredItems).reduce((a, b) => a + b, 0);
        assert.equal(reqTotal, map.totalBlocks);
    }
});

test('Building Gadgets 2 split slices reassemble cleanly into the exact full 3D structure', () => {
    const w = 256, h = 128, gray = makeScene(w, h);
    const s = E.settings({ mode: 'mapart', mapsWide: 2, mapsHigh: 1, mapLayout: 'staircase', mapShading: 'grayscale', mapPalette: 'snow_stone', mapMaxHeight: 16 });
    const map = M.build(gray, null, w, h, s);
    const full = parseBG2(M.buildingGadgets(map, s));
    const splits = M.bg2Splits(map, 60000);
    assert.ok(splits.length >= 2, '2x1 map should split into at least 2 sections');
    const combined = new Map();
    for (const sl of splits) {
        assert.ok(sl.volume <= 60000 || sl.depth <= 2);
        const part = parseBG2(M.buildingGadgets(map, s, sl));
        for (const [key, blockId] of part.blocks.entries()) {
            const [lx, ly, lz] = key.split(',').map(Number);
            const gKey = `${sl.offsetX + lx},${sl.offsetY + ly},${sl.offsetZ + lz}`;
            assert.ok(!combined.has(gKey), `duplicate block at ${gKey}`);
            combined.set(gKey, blockId);
        }
    }
    assert.equal(combined.size, full.blocks.size);
    for (const [k, v] of full.blocks.entries()) assert.equal(combined.get(k), v);
});

test('bg2Splits picks minimum-part continuous tiling and keeps tall 2x3 maps to <=7 parts', () => {
    // Synthetic 128x128 map whose top 90 rows are flat (height 1) and bottom 38 rows span height 33.
    const w = 128, h = 128;
    const heights = new Int16Array(w * h);
    const northHeights = new Int16Array(w);
    for (let z = 90; z < h; z++) {
        for (let x = 0; x < w; x++) heights[z * w + x] = z - 90 < 32 ? (z - 90) : 32;
    }
    const synthetic = { w, h, heights, northHeights, supportKey: 'none' };
    const shallowSplits = M.bg2Splits(synthetic, 100000);
    assert.ok(shallowSplits[0].depth >= 91, `Part 1 should include all 90 flat rows + north row, got depth ${shallowSplits[0].depth}`);
    assert.ok(shallowSplits.every(sl => sl.volume <= 100000));

    // Under default BG2_MAX_PASTE_VOLUME (500k), a worst-case 2x3 map with full height 33
    // uses continuous full-width Z-strips (<=7 parts total, down from 12 per-map and ~34 originally).
    const bigW = 256, bigH = 384;
    const bigHeights = new Int16Array(bigW * bigH);
    const bigNorth = new Int16Array(bigW);
    for (let z = 0; z < bigH; z++) {
        for (let x = 0; x < bigW; x++) bigHeights[z * bigW + x] = (x + z) % 33;
    }
    const bigSplits = M.bg2Splits({ w: bigW, h: bigH, heights: bigHeights, northHeights: bigNorth, supportKey: 'none' });
    assert.equal(M.BG2_MAX_PASTE_VOLUME, 500000);
    assert.ok(bigSplits.length <= 7, `2x3 height-33 map should need <=7 parts, got ${bigSplits.length}`);
    assert.ok(bigSplits.every(sl => sl.volume <= M.BG2_MAX_PASTE_VOLUME));
});

test('buildingGadgetsZip builds a valid PKZIP archive with paste guide and exact reassemblable parts', async () => {
    const w = 256, h = 128, gray = makeScene(w, h);
    const s = E.settings({ mode: 'mapart', mapsWide: 2, mapsHigh: 1, mapLayout: 'staircase', mapShading: 'grayscale', mapPalette: 'snow_stone', mapMaxHeight: 16, planName: 'zip-test' });
    const map = M.build(gray, null, w, h, s);
    const slices = M.bg2Splits(map, 60000);
    const zip = await M.buildingGadgetsZip(map, s, slices);

    // Independently parse PKZIP End-of-Central-Directory and every Central/Local entry.
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    let eocd = -1;
    for (let i = zip.length - 22; i >= 0; i--) {
        if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    assert.ok(eocd >= 0, 'ZIP must contain EOCD signature');
    const count = view.getUint16(eocd + 10, true);
    assert.equal(count, slices.length + 1, 'ZIP must contain paste guide + all slices');
    const dec = new TextDecoder();
    const files = new Map();
    let cdPos = view.getUint32(eocd + 16, true);
    for (let i = 0; i < count; i++) {
        assert.equal(view.getUint32(cdPos, true), 0x02014b50);
        const method = view.getUint16(cdPos + 10, true);
        const compSize = view.getUint32(cdPos + 20, true);
        const uncompSize = view.getUint32(cdPos + 24, true);
        const nameLen = view.getUint16(cdPos + 28, true);
        const extraLen = view.getUint16(cdPos + 30, true);
        const commentLen = view.getUint16(cdPos + 32, true);
        const localOff = view.getUint32(cdPos + 42, true);
        const name = dec.decode(zip.subarray(cdPos + 46, cdPos + 46 + nameLen));
        cdPos += 46 + nameLen + extraLen + commentLen;

        assert.equal(view.getUint32(localOff, true), 0x04034b50);
        const lNameLen = view.getUint16(localOff + 26, true);
        const lExtraLen = view.getUint16(localOff + 28, true);
        const dataStart = localOff + 30 + lNameLen + lExtraLen;
        const rawComp = zip.subarray(dataStart, dataStart + compSize);
        const raw = method === 8 ? zlib.inflateRawSync(rawComp) : rawComp;
        assert.equal(raw.length, uncompSize);
        files.set(name, dec.decode(raw));
    }

    assert.ok(files.has('00-paste-guide.txt'), 'ZIP must include paste guide');
    const full = parseBG2(M.buildingGadgets(map, s));
    const combined = new Map();
    slices.forEach((sl, idx) => {
        const pad = String(slices.length).length < 2 ? 2 : String(slices.length).length;
        const fname = `${String(idx + 1).padStart(pad, '0')}-part-${idx + 1}_X${sl.offsetX}_Y${sl.offsetY}_Z${sl.offsetZ}.json`;
        assert.ok(files.has(fname), `ZIP missing ${fname}`);
        const part = parseBG2(JSON.parse(files.get(fname)));
        for (const [key, blockId] of part.blocks.entries()) {
            const [lx, ly, lz] = key.split(',').map(Number);
            const gKey = `${sl.offsetX + lx},${sl.offsetY + ly},${sl.offsetZ + lz}`;
            assert.ok(!combined.has(gKey), `duplicate block at ${gKey}`);
            combined.set(gKey, blockId);
        }
    });
    assert.equal(combined.size, full.blocks.size);
    for (const [k, v] of full.blocks.entries()) assert.equal(combined.get(k), v);
});

test('Vanilla Structure (.nbt) and Litematica (.litematic) binary NBT round-trip every voxel exactly', () => {
    const w = 37, h = 29, gray = makeScene(w, h); // prime dims exercise bit-packing across 64-bit long boundaries
    const s = E.settings({ mode: 'mapart', mapLayout: 'staircase', mapShading: 'grayscale', mapPalette: 'snow_stone', mapSupport: 'glass', mapMaxHeight: 16, planName: 'test-map' });
    const map = M.build(gray, null, w, h, s);
    const bg2 = parseBG2(M.buildingGadgets(map, s));

    // 1. Verify .nbt structure
    const rawNbt = M.nbtStructure(map);
    const unzippedNbt = zlib.gunzipSync(zlib.gzipSync(rawNbt));
    const { root: nbt } = parseNBT(unzippedNbt);
    assert.deepEqual(nbt.size, [w, map.structureHeight, h + 1]);
    assert.equal(nbt.blocks.length, map.totalBlocks);
    for (const b of nbt.blocks) {
        const key = `${b.pos[0]},${b.pos[1]},${b.pos[2]}`;
        assert.equal(nbt.palette[b.state].Name, bg2.blocks.get(key));
    }

    // 2. Verify .litematic schematic + TightLongBackedIntArray decoding
    const rawLite = M.litematic(map, s);
    const unzippedLite = zlib.gunzipSync(zlib.gzipSync(rawLite));
    const { root: lite } = parseNBT(unzippedLite);
    assert.equal(lite.Version, 6);
    assert.equal(lite.SubVersion, 1);
    assert.equal(lite.Metadata.TotalBlocks, map.totalBlocks);
    assert.equal(lite.Metadata.TotalVolume, w * map.structureHeight * (h + 1));
    const region = lite.Regions['test-map'];
    assert.equal(region.Size.x, w);
    assert.equal(region.Size.y, map.structureHeight);
    assert.equal(region.Size.z, h + 1);
    const palette = region.BlockStatePalette.map(p => p.Name);
    assert.equal(palette[0], 'minecraft:air');
    const bits = BigInt(Math.max(2, Math.ceil(Math.log2(palette.length))));
    const mask = (1n << bits) - 1n;
    const longs = region.BlockStates;
    const sizeX = BigInt(w), sizeZ = BigInt(h + 1), sizeLayer = sizeX * sizeZ;
    let nonAir = 0;
    for (let y = 0; y < map.structureHeight; y++) {
        for (let z = 0; z < h + 1; z++) {
            for (let x = 0; x < w; x++) {
                const idx = BigInt(y) * sizeLayer + BigInt(z) * sizeX + BigInt(x);
                const startOff = idx * bits;
                const startArr = Number(startOff >> 6n);
                const endArr = Number(((idx + 1n) * bits - 1n) >> 6n);
                const bitOff = startOff & 63n;
                let val;
                if (startArr === endArr) {
                    val = Number((BigInt.asUintN(64, longs[startArr]) >> bitOff) & mask);
                } else {
                    const endOff = 64n - bitOff;
                    val = Number(((BigInt.asUintN(64, longs[startArr]) >> bitOff) | (BigInt.asUintN(64, longs[endArr]) << endOff)) & mask);
                }
                const blockName = palette[val];
                const expected = bg2.blocks.get(`${x},${y},${z}`) || 'minecraft:air';
                assert.equal(blockName, expected, `litematic mismatch at (${x},${y},${z})`);
                if (blockName !== 'minecraft:air') nonAir++;
            }
        }
    }
    assert.equal(nonAir, map.totalBlocks);
});

test('1x1 grayscale tuning (grayscale6/8, auto-levels, contour boost, dither strength) stays shade-accurate', () => {
    const w = 128, h = 128;
    // Low-contrast scene (grey 80..170) with a crisp dark silhouette line.
    const lowContrast = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let v = 80 + (x / (w - 1)) * 90;
        if (Math.abs(x - 64) <= 1 && y > 20 && y < 108) v = 60;
        lowContrast[y * w + x] = v;
    }
    for (const pal of ['grayscale6', 'grayscale8']) {
        const s = E.settings({
            mode: 'mapart', mapLayout: 'staircase', mapShading: 'grayscale',
            mapPalette: pal, mapDither: 'floyd', mapDitherStrength: 65,
            mapAutoLevels: true, mapLineBoost: 35, mapMaxHeight: 32
        });
        const map = M.build(lowContrast, null, w, h, s);
        assertExactMinecraftShades(map, 32);
        // Auto-levels should stretch low-contrast 80..170 across both dark and bright tones.
        let minL = 255, maxL = 0;
        for (let i = 0; i < w * h; i++) {
            const v = map.rgba[i * 4];
            if (v < minL) minL = v;
            if (v > maxL) maxL = v;
        }
        assert.ok(minL <= 53, `${pal}: auto-levels should reach dark blocks, got min ${minL}`);
        assert.ok(maxL >= 220, `${pal}: auto-levels should reach bright white, got max ${maxL}`);
        assert.ok(map.counts.every(c => Number.isFinite(c.base)), 'all material counts should include swatch base');
    }
});

