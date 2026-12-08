/* Blackboard Studio 9 — processing engine. Adapted from the supplied v8.5. */
(function(root){
"use strict";
const PRESETS = {
    panel:     { name:'Manga Panel', desc:'Ink + solid blacks + screentone', lab:[
        {label:'Ink Level',min:10,max:160,step:1,def:70},{label:'Tone Size',min:3,max:12,step:1,def:5},{label:'Tone Steps',min:0,max:6,step:1,def:3}]},
    softink:   { name:'Soft Ink', desc:'Smooth contours + deep shadows', lab:[
        {label:'Blur Sigma',min:2,max:40,step:1,def:12},{label:'Edge Threshold',min:5,max:80,step:1,def:12},{label:'Shadow Cutoff',min:0,max:160,step:1,def:48}]},
    animeink:  { name:'Anime Ink+', desc:'Clean edges + shadow fill', lab:[
        {label:'Blur Sigma',min:2,max:80,step:1,def:14},{label:'Edge Threshold',min:5,max:120,step:1,def:30},{label:'Shadow Depth',min:0,max:80,step:1,def:25}]},
    manga:     { name:'Manga', desc:'Sleek ink lines', lab:[
        {label:'Blur Sigma',min:2,max:80,step:1,def:10},{label:'Edge Threshold',min:5,max:120,step:1,def:22},{label:'Post Threshold',min:10,max:200,step:1,def:128}]},
    lineart:   { name:'Line Art', desc:'DoG edge detection', lab:[
        {label:'Sigma Small',min:2,max:40,step:1,def:8},{label:'Sigma Large',min:10,max:100,step:1,def:30},{label:'Threshold',min:0,max:100,step:1,def:18}]},
    bold:      { name:'Bold', desc:'Thick graphic strokes', lab:[
        {label:'Blur Sigma',min:5,max:100,step:1,def:25},{label:'Threshold',min:10,max:150,step:1,def:55},{label:'Line Widen',min:0,max:5,step:1,def:2}]},
    solid:     { name:'Solid', desc:'Flat cel shading', lab:[
        {label:'Quantize Levels',min:2,max:8,step:1,def:3},{label:'Edge Threshold',min:0,max:80,step:1,def:20},{label:'Smoothing',min:0,max:10,step:1,def:2}]},
    canny:     { name:'Canny+', desc:'Linked edge outlines', lab:[
        {label:'Low Threshold',min:5,max:100,step:1,def:20},{label:'High Threshold',min:20,max:200,step:1,def:60},{label:'Blur Sigma',min:2,max:40,step:1,def:8}]},
    xdog:      { name:'XDoG', desc:'Extended DoG for anime', lab:[
        {label:'Sigma 1',min:2,max:40,step:1,def:6},{label:'Sigma 2',min:10,max:120,step:1,def:40},{label:'Phi',min:80,max:300,step:1,def:150}]},
    sauvola:   { name:'Sauvola', desc:'Local adaptive threshold', lab:[
        {label:'Window Radius',min:3,max:30,step:1,def:10},{label:'Weight k',min:1,max:50,step:1,def:12},{label:'Offset R',min:10,max:200,step:1,def:128}]},
    wolf:      { name:'Wolf', desc:'Uneven lighting fix', lab:[
        {label:'Window',min:5,max:40,step:1,def:15},{label:'k Factor',min:1,max:50,step:1,def:18},{label:'Offset',min:0,max:100,step:1,def:0}]},
    hybrid:    { name:'Hybrid', desc:'Edges + tonal fill', lab:[
        {label:'Edge Weight',min:0,max:100,step:1,def:60},{label:'Tone Levels',min:2,max:10,step:1,def:4},{label:'Blend',min:0,max:100,step:1,def:50}]},
    darkart:   { name:'Dark Art', desc:'Shadow detail emphasis', lab:[
        {label:'Shadow Boost',min:0,max:100,step:1,def:40},{label:'Edge Threshold',min:5,max:80,step:1,def:20},{label:'Merge',min:0,max:100,step:1,def:60}]},
    floyd:     { name:'Dither FS', desc:'Floyd-Steinberg diffusion', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Spread',min:50,max:150,step:1,def:100},{label:'Pre-blur',min:0,max:20,step:1,def:0}]},
    atkinson:  { name:'Atkinson', desc:'High-contrast dither', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Passes',min:1,max:4,step:1,def:1},{label:'Pre-blur',min:0,max:20,step:1,def:0}]},
    jjn:       { name:'JJN', desc:'Jarvis-Judice-Ninke', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Spread',min:50,max:150,step:1,def:100},{label:'Pre-blur',min:0,max:20,step:1,def:0}]},
    stucki:    { name:'Stucki', desc:'Smooth serpentine', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Spread',min:50,max:150,step:1,def:100},{label:'Pre-blur',min:0,max:20,step:1,def:0}]},
    sierra:    { name:'Sierra', desc:'Crisp serpentine', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Spread',min:50,max:150,step:1,def:100},{label:'Pre-blur',min:0,max:20,step:1,def:0}]},
    ordered:   { name:'Bayer', desc:'Ordered 4×4 dither', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Strength',min:10,max:100,step:1,def:100},{label:'Pre-blur',min:0,max:20,step:1,def:0}]},
    bayer8:    { name:'Bayer 8×8', desc:'Smooth ordered dither', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Strength',min:10,max:100,step:1,def:100},{label:'Pre-blur',min:0,max:20,step:1,def:0}]},
    ign:       { name:'IGN', desc:'Interleaved gradient noise', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Noise Scale',min:10,max:200,step:1,def:100},{label:'Strength',min:10,max:100,step:1,def:100}]},
    bluenoise: { name:'Grain', desc:'Deterministic hashed grain', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Grain Size',min:10,max:100,step:1,def:40},{label:'Strength',min:10,max:100,step:1,def:100}]},
    bradley:   { name:'Bradley', desc:'Adaptive threshold', lab:[
        {label:'Window',min:3,max:40,step:1,def:12},{label:'Bias',min:-30,max:30,step:1,def:-5},{label:'Post Blur',min:0,max:10,step:1,def:0}]},
    adaptive:  { name:'Adaptive', desc:'Region-aware threshold', lab:[
        {label:'Block Size',min:4,max:40,step:1,def:16},{label:'Bias',min:-30,max:30,step:1,def:0},{label:'Smooth',min:0,max:10,step:1,def:1}]},
    crosshatch:{ name:'Crosshatch', desc:'Diagonal line shading', lab:[
        {label:'Line Spacing',min:3,max:30,step:1,def:8},{label:'Angle Layers',min:1,max:4,step:1,def:3},{label:'Threshold',min:10,max:255,step:1,def:230}]},
    pencil:    { name:'Pencil', desc:'Multi-angle hatching', lab:[
        {label:'Line Spacing',min:3,max:30,step:1,def:6},{label:'Density',min:1,max:20,step:1,def:8},{label:'Cutoff',min:50,max:255,step:1,def:235}]},
    halftone:  { name:'Halftone', desc:'Screentone dot matrix', lab:[
        {label:'Dot Spacing',min:4,max:30,step:1,def:8},{label:'Angle',min:0,max:90,step:1,def:45},{label:'Threshold',min:10,max:200,step:1,def:128}]},
    stipple:   { name:'Stipple', desc:'Organic dot texture', lab:[
        {label:'Dot Size',min:1,max:8,step:1,def:2},{label:'Density',min:10,max:100,step:1,def:50},{label:'Threshold',min:10,max:255,step:1,def:230}]},
    woodcut:   { name:'Woodcut', desc:'Flow-line engraving', lab:[
        {label:'Line Spacing',min:2,max:20,step:1,def:5},{label:'Direction',min:0,max:180,step:1,def:90},{label:'Threshold',min:10,max:255,step:1,def:230}]},
    threshold: { name:'Threshold', desc:'Plain binarize', lab:[
        {label:'Threshold',min:0,max:255,step:1,def:128},{label:'Unused',min:0,max:100,step:1,def:50},{label:'Unused',min:0,max:100,step:1,def:50}]}
};

function gaussBlur(src, w, h, radius) {
    if (radius <= 0) return new Float32Array(src);
    if (radius >= 3) return boxBlur3(src, w, h, radius);
    const r = Math.ceil(radius * 2.5);
    const kernel = new Float32Array(r * 2 + 1);
    let sum = 0;
    for (let i = -r; i <= r; i++) {
        const v = Math.exp(-(i * i) / (2 * radius * radius));
        kernel[i + r] = v;
        sum += v;
    }
    for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;

    const tmp = new Float32Array(w * h);
    const out = new Float32Array(w * h);
    const xInnerStart = Math.min(w, r), xInnerEnd = Math.max(xInnerStart, w - r);
    const yInnerStart = Math.min(h, r), yInnerEnd = Math.max(yInnerStart, h - r);

    // Horizontal pass
    for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < xInnerStart; x++) {
            let val = 0;
            for (let k = -r; k <= r; k++) {
                const sx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
                val += src[row + sx] * kernel[k + r];
            }
            tmp[row + x] = val;
        }
        for (let x = xInnerStart; x < xInnerEnd; x++) {
            let val = 0;
            const base = row + x - r;
            for (let k = 0; k < kernel.length; k++) val += src[base + k] * kernel[k];
            tmp[row + x] = val;
        }
        for (let x = xInnerEnd; x < w; x++) {
            let val = 0;
            for (let k = -r; k <= r; k++) {
                const sx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
                val += src[row + sx] * kernel[k + r];
            }
            tmp[row + x] = val;
        }
    }
    // Vertical pass
    for (let y = 0; y < yInnerStart; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
            let val = 0;
            for (let k = -r; k <= r; k++) {
                const sy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
                val += tmp[sy * w + x] * kernel[k + r];
            }
            out[row + x] = val;
        }
    }
    for (let y = yInnerStart; y < yInnerEnd; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
            let val = 0;
            let idx = (y - r) * w + x;
            for (let k = 0; k < kernel.length; k++, idx += w) val += tmp[idx] * kernel[k];
            out[row + x] = val;
        }
    }
    for (let y = yInnerEnd; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
            let val = 0;
            for (let k = -r; k <= r; k++) {
                const sy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
                val += tmp[sy * w + x] * kernel[k + r];
            }
            out[row + x] = val;
        }
    }
    return out;
}

// Difference of Gaussians for edge detection
function dogEdges(gray, w, h, sigma1, sigma2) {
    const g1 = gaussBlur(gray, w, h, sigma1);
    const g2 = gaussBlur(gray, w, h, sigma2);
    const out = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
        const diff = g1[i] - g2[i];
        out[i] = Math.min(255, Math.max(0, Math.abs(diff) * 2.5));
    }
    return out;
}

// Median filter for denoising, with clamp-to-edge borders.
// A sliding 256-bin histogram (Huang's algorithm) gives exactly the result of sorting
// every window, but costs O(radius) per pixel instead of O(radius² log radius).
function medianFilter(gray, w, h, radius) {
    const out = new Float32Array(w * h);
    const levels = new Uint8ClampedArray(gray); // same 0-255 rounding the sorted window used
    const span = 2 * radius + 1, half = (span * span) >> 1;
    const hist = new Int32Array(256), rows = new Int32Array(span);
    const clampX = x => x < 0 ? 0 : x >= w ? w - 1 : x;
    for (let y = 0; y < h; y++) {
        for (let k = 0; k < span; k++) { const sy = y - radius + k; rows[k] = (sy < 0 ? 0 : sy >= h ? h - 1 : sy) * w; }
        hist.fill(0);
        for (let dx = -radius; dx <= radius; dx++) { const sx = clampX(dx); for (let k = 0; k < span; k++) hist[levels[rows[k] + sx]]++; }
        for (let x = 0; x < w; x++) {
            if (x > 0) {
                const gone = clampX(x - radius - 1), added = clampX(x + radius);
                if (gone !== added) for (let k = 0; k < span; k++) { hist[levels[rows[k] + gone]]--; hist[levels[rows[k] + added]]++; }
            }
            let v = 0, seen = hist[0];
            while (seen <= half) seen += hist[++v];
            out[y * w + x] = v;
        }
    }
    return out;
}

// Unsharp mask for sharpening
function unsharpMask(gray, w, h, amount) {
    if (amount <= 0) return new Float32Array(gray);
    const blurred = gaussBlur(gray, w, h, 1.2);
    const out = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
        // A soft noise floor keeps small texture fluctuations from becoming ink.
        const difference = gray[i] - blurred[i];
        const detail = Math.sign(difference) * Math.max(0, Math.abs(difference) - 8);
        out[i] = Math.min(255, Math.max(0, gray[i] + detail * amount * 0.5));
    }
    return out;
}

// Local contrast enhancement (CLAHE-inspired)
// Gaussian blur approximated by three box blurs (clamp-to-edge). Cost does not depend on
// sigma, which matters for very wide blurs where the exact kernel has hundreds of taps.
function boxBlur3(src, w, h, sigma) {
    const n = 3, ideal = Math.sqrt(12 * sigma * sigma / n + 1);
    let lower = Math.floor(ideal); if (lower % 2 === 0) lower--;
    const lowerCount = Math.round((12 * sigma * sigma - n * lower * lower - 4 * n * lower - 3 * n) / (-4 * lower - 4));
    let a = Float32Array.from(src), b = new Float32Array(w * h);
    const pass = (from, to, length, count, step, stride, r) => {
        const scale = 1 / (2 * r + 1), at = k => k < 0 ? 0 : k >= length ? length - 1 : k;
        for (let line = 0; line < count; line++) {
            const base = line * stride;
            let sum = 0;
            for (let k = -r; k <= r; k++) sum += from[base + at(k) * step];
            for (let i = 0; i < length; i++) {
                to[base + i * step] = sum * scale;
                sum += from[base + at(i + r + 1) * step] - from[base + at(i - r) * step];
            }
        }
    };
    for (let k = 0; k < n; k++) {
        const r = ((k < lowerCount ? lower : lower + 2) - 1) / 2;
        pass(a, b, w, h, 1, w, r);   // horizontal
        pass(b, a, h, w, w, 1, r);   // vertical
    }
    return a;
}

function localContrast(gray, w, h, strength) {
    if (strength <= 0) return new Uint8ClampedArray(gray);
    const blurred = boxBlur3(gray, w, h, Math.max(3, Math.floor(w / 20)));
    const out = new Float32Array(w * h);
    const s = strength / 100;
    for (let i = 0; i < w * h; i++) {
        const diff = gray[i] - blurred[i];
        out[i] = Math.min(255, Math.max(0, gray[i] + diff * s * 1.5));
    }
    return out;
}

// Simple connected component removal by size (zero per-pixel allocations)
function removeSmallComponents(mask, w, h, minSize) {
    if (minSize <= 0) return mask;
    const total = w * h;
    const visited = new Uint8Array(total);
    const out = new Uint8Array(total);
    const stack = new Int32Array(total);
    const region = new Int32Array(total);

    for (let idx = 0; idx < total; idx++) {
        if (visited[idx] || !mask[idx]) continue;
        let top = 0, count = 0;
        stack[top++] = idx;
        visited[idx] = 1;
        while (top > 0) {
            const ci = stack[--top];
            region[count++] = ci;
            const cx = ci % w;
            if (cx > 0) { const ni = ci - 1; if (!visited[ni] && mask[ni]) { visited[ni] = 1; stack[top++] = ni; } }
            if (cx + 1 < w) { const ni = ci + 1; if (!visited[ni] && mask[ni]) { visited[ni] = 1; stack[top++] = ni; } }
            if (ci >= w) { const ni = ci - w; if (!visited[ni] && mask[ni]) { visited[ni] = 1; stack[top++] = ni; } }
            if (ci + w < total) { const ni = ci + w; if (!visited[ni] && mask[ni]) { visited[ni] = 1; stack[top++] = ni; } }
        }
        if (count >= minSize) {
            for (let k = 0; k < count; k++) out[region[k]] = 1;
        }
    }
    return out;
}

// Morphological closing bridges narrow breaks, then restores stroke thickness.
// Square box dilation/erosion factors into separable 1D sliding-count passes (O(1) per pixel).
function repairGaps(mask, w, h, radius) {
    if (!radius) return mask;
    const total = w * h;
    let src = mask;
    const tmp = new Uint8Array(total);
    const pass1D = (from, to, len, lines, step, stride, r, target) => {
        const other = 1 - target;
        const initEnd = Math.min(len - 1, r);
        for (let line = 0; line < lines; line++) {
            const base = line * stride;
            let hits = 0;
            for (let k = 0; k <= initEnd; k++) if (from[base + k * step] === target) hits++;
            for (let i = 0; i < len; i++) {
                to[base + i * step] = hits > 0 ? target : other;
                const leave = i - r, enter = i + r + 1;
                if (leave >= 0 && from[base + leave * step] === target) hits--;
                if (enter < len && from[base + enter * step] === target) hits++;
            }
        }
    };
    for (const target of [1, 0]) {
        const out = new Uint8Array(total);
        pass1D(src, tmp, w, h, 1, w, radius, target);
        pass1D(tmp, out, h, w, w, 1, radius, target);
        src = out;
    }
    return src;
}

// Fill small white holes inside black regions (zero per-pixel allocations)
function fillHoles(mask, w, h, maxSize) {
    if (maxSize <= 0) return mask;
    const total = w * h;
    const visited = new Uint8Array(total);
    const out = new Uint8Array(mask);
    const stack = new Int32Array(total);
    const hole = new Int32Array(total);
    let top = 0;

    // Flood fill white regions from border (these are background)
    for (let x = 0; x < w; x++) {
        if (!mask[x] && !visited[x]) { stack[top++] = x; visited[x] = 1; }
        const bi = (h - 1) * w + x;
        if (!mask[bi] && !visited[bi]) { stack[top++] = bi; visited[bi] = 1; }
    }
    for (let y = 0; y < h; y++) {
        const li = y * w;
        if (!mask[li] && !visited[li]) { stack[top++] = li; visited[li] = 1; }
        const ri = li + w - 1;
        if (!mask[ri] && !visited[ri]) { stack[top++] = ri; visited[ri] = 1; }
    }
    while (top > 0) {
        const ci = stack[--top];
        const cx = ci % w;
        if (cx > 0) { const ni = ci - 1; if (!visited[ni] && !mask[ni]) { visited[ni] = 1; stack[top++] = ni; } }
        if (cx + 1 < w) { const ni = ci + 1; if (!visited[ni] && !mask[ni]) { visited[ni] = 1; stack[top++] = ni; } }
        if (ci >= w) { const ni = ci - w; if (!visited[ni] && !mask[ni]) { visited[ni] = 1; stack[top++] = ni; } }
        if (ci + w < total) { const ni = ci + w; if (!visited[ni] && !mask[ni]) { visited[ni] = 1; stack[top++] = ni; } }
    }
    // Any unvisited white pixel is an interior hole — fill if small
    for (let idx = 0; idx < total; idx++) {
        if (mask[idx] || visited[idx]) continue;
        let hTop = 0, count = 0;
        stack[hTop++] = idx;
        visited[idx] = 1;
        while (hTop > 0) {
            const ci = stack[--hTop];
            hole[count++] = ci;
            const cx = ci % w;
            if (cx > 0) { const ni = ci - 1; if (!visited[ni] && !mask[ni]) { visited[ni] = 1; stack[hTop++] = ni; } }
            if (cx + 1 < w) { const ni = ci + 1; if (!visited[ni] && !mask[ni]) { visited[ni] = 1; stack[hTop++] = ni; } }
            if (ci >= w) { const ni = ci - w; if (!visited[ni] && !mask[ni]) { visited[ni] = 1; stack[hTop++] = ni; } }
            if (ci + w < total) { const ni = ci + w; if (!visited[ni] && !mask[ni]) { visited[ni] = 1; stack[hTop++] = ni; } }
        }
        if (count <= maxSize) {
            for (let k = 0; k < count; k++) out[hole[k]] = 1;
        }
    }
    return out;
}

// Bayer ordered dither matrices
const BAYER4 = [
    [0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]
];
const fract = v => v - Math.floor(v);
const BAYER8 = Array.from({length:64}, (_,i) => {
    const x=i%8, y=Math.floor(i/8);
    return 4*BAYER4[y%4][x%4]+[[0,2],[3,1]][Math.floor(y/4)][Math.floor(x/4)];
});

/* ══════════════════════════════════════
   PRESET RENDER FUNCTIONS — QUALITY UPGRADED
   ══════════════════════════════════════ */

// Line hatching whose ink coverage follows tone. Layers of parallel lines fill in one after
// another as the tone darkens, and each layer's lines thicken from nothing to `duty` of the
// spacing. A lookup table corrects for overlapping layers so coverage matches darkness;
// anything darker than the layers can reach is drawn solid.
function hatchTone(darkness, w, h, out, spacing, angles, wobble) {
    const L = angles.length, duty = 1 - Math.pow(0.1, 1 / L);
    const coverage = d => { let clear = 1; for (let k = 0; k < L; k++) clear *= 1 - duty * Math.min(1, Math.max(0, d * L - k)); return 1 - clear; };
    const full = coverage(1), lut = new Float32Array(257);
    for (let i = 0; i <= 256; i++) {
        const target = i / 256;
        if (target >= full) { lut[i] = 2; continue; }
        let lo = 0, hi = 1;
        for (let it = 0; it < 24; it++) { const mid = (lo + hi) / 2; if (coverage(mid) < target) lo = mid; else hi = mid; }
        lut[i] = hi;
    }
    const cosA = angles.map(Math.cos), sinA = angles.map(Math.sin);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, d = darkness[i];
        if (d <= 0) continue;
        const t = lut[Math.round(Math.min(1, d) * 256)];
        if (t > 1) { out[i] = 1; continue; }
        for (let k = 0; k < L; k++) {
            const share = Math.min(1, t * L - k);
            if (share <= 0) break;
            const half = share * duty * spacing / 2;
            let pos = (x + 0.5) * cosA[k] + (y + 0.5) * sinA[k];
            if (wobble) pos += wobble * (Math.sin(x * 0.071 + k * 1.7) + Math.sin(y * 0.053 + k * 2.9));
            pos %= spacing; if (pos < 0) pos += spacing;
            if (pos < half || pos > spacing - half) { out[i] = 1; break; }
        }
    }
}
// Share of a square cell of side s covered by a centred disc of radius r.
function dotArea(r, s) {
    const half = s / 2;
    if (r <= half) return Math.PI * r * r / (s * s);
    if (r >= half * Math.SQRT2) return 1;
    const segment = r * r * Math.acos(half / r) - half * Math.sqrt(r * r - half * half);
    return (Math.PI * r * r - 4 * segment) / (s * s);
}
// Stipple placement shared by rendering and calibration: error-diffuse the wanted dot density over
// the cell grid and stamp a slightly jittered round dot in each chosen cell.
function stampStipple(want, gw, gh, step, dotR, w, h, out) {
    for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
        const i = cy*gw+cx, v = want[i], dot = v >= 0.5, err = v - (dot ? 1 : 0);
        if (cx+1 < gw) want[i+1] += err * 7/16;
        if (cy+1 < gh) { if (cx > 0) want[i+gw-1] += err * 3/16; want[i+gw] += err * 5/16; if (cx+1 < gw) want[i+gw+1] += err * 1/16; }
        if (!dot) continue;
        const ox = cx*step + Math.floor(step/2) + Math.round((pixelHash(cx, cy, 7) - 0.5) * dotR);
        const oy = cy*step + Math.floor(step/2) + Math.round((pixelHash(cx, cy, 11) - 0.5) * dotR);
        for (let dy = -dotR; dy <= dotR; dy++) for (let dx = -dotR; dx <= dotR; dx++) {
            if (dx*dx + dy*dy > dotR*dotR) continue;
            const nx = ox + dx, ny = oy + dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) out[ny*w+nx] = 1;
        }
    }
}
// How much paper a given dot density covers, measured once per dot size on a flat test field,
// then inverted so a wanted coverage maps straight to a dot density.
const stippleCurves = new Map();
function stippleCurve(dotR) {
    if (stippleCurves.has(dotR)) return stippleCurves.get(dotR);
    const step = dotR + 1, cells = 40, size = cells * step, samples = 20, measured = [0];
    for (let k = 1; k <= samples; k++) {
        const out = new Uint8Array(size * size);
        stampStipple(new Float32Array(cells * cells).fill(k / samples), cells, cells, step, dotR, size, size, out);
        let ink = 0, n = 0;
        for (let y = size >> 2; y < size - (size >> 2); y++) for (let x = size >> 2; x < size - (size >> 2); x++) { ink += out[y*size+x]; n++; }
        measured.push(Math.max(measured[k-1], ink / n));
    }
    const full = measured[samples];
    const density = cover => {
        let k = 1;
        while (k < samples && measured[k] < cover) k++;
        const lo = measured[k-1], hi = measured[k];
        return (k - 1 + (hi > lo ? (cover - lo) / (hi - lo) : 1)) / samples;
    };
    const curve = { full, density };
    stippleCurves.set(dotR, curve);
    return curve;
}
// Manga and Bold find edges at a fine fixed scale against a hard threshold, so on big walls
// their edges fade out. Their blur sizes are tuned for a 384 px wall and grow beyond that.
function wallScale(w, h) { return Math.max(1, Math.max(w, h) / 384); }
// Darkness in [0,1] relative to a paper level: tones at or above `paper` stay blank.
function darknessBelow(gray, paper) {
    const out = new Float32Array(gray.length);
    for (let i = 0; i < gray.length; i++) out[i] = Math.max(0, Math.min(1, (paper - gray[i]) / paper));
    return out;
}
// Uniform value in [0,1) for a pixel, stable across renders.
function pixelHash(x, y, seed) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function getLab(S) {
    const v = S.labVals[S.preset] || PRESETS[S.preset].lab.map(l => l.def);
    return v;
}

function renderPreset(gray, w, h, thresh, extra, lw, S) {
    const lab = getLab(S);
    const preset = S.preset;
    const out = new Uint8Array(w * h);

    // Helper: apply threshold with hysteresis for cleaner edges
    function applyThreshold(edgeMap, t) {
        for (let i = 0; i < w*h; i++) out[i] = edgeMap[i] > t ? 1 : 0;
    }

    // Helper: grow ink by n pixels (4-connected), for line weight
    function dilate(mask, n) {
        let src = mask;
        for (let pass = 0; pass < n; pass++) {
            const d = new Uint8Array(w*h);
            for (let y = 0; y < h; y++) for (let x = 0, i = y*w; x < w; x++, i++) {
                if (src[i] || (x > 0 && src[i-1]) || (x < w-1 && src[i+1]) || (y > 0 && src[i-w]) || (y < h-1 && src[i+w])) d[i] = 1;
            }
            src = d;
        }
        return src;
    }

    // Helper: shrink ink by n pixels; anything touching the image border also shrinks
    function erode(mask, n) {
        let src = mask;
        for (let pass = 0; pass < n; pass++) {
            const e = new Uint8Array(w*h);
            for (let y = 1; y < h-1; y++) for (let x = 1, i = y*w+1; x < w-1; x++, i++) {
                if (src[i] && src[i-1] && src[i+1] && src[i-w] && src[i+w]) e[i] = 1;
            }
            src = e;
        }
        return src;
    }

    switch(preset) {
        case 'panel': {
            // For existing comic art. Dark ink (lines, hair, lettering) stays solid; colour and grey
            // areas become a 45° dot screentone; tone boundaries without a drawn line get one on
            // their darker side, so existing lines don't pick up halos.
            const inkLevel = lab[0], pitch = Math.max(3, lab[1]), steps = lab[2], scale = wallScale(w, h);
            const fine = gaussBlur(gray, w, h, 0.7 * scale), coarse = gaussBlur(gray, w, h, 2.2 * scale), edgeT = 44 - extra * 4;
            let ink = new Uint8Array(w*h);
            for (let i = 0; i < w*h; i++) if (gray[i] < inkLevel || coarse[i] - fine[i] > edgeT) ink[i] = 1;
            // Tiny specks are printed screentone dots or grain in the source, not drawn ink.
            const minSpeck = Math.max(2, Math.min(12, Math.round(12 * Math.min(1, (w * h) / (240 * 160)))));
            ink = removeSmallComponents(ink, w, h, minSpeck);
            // Read tones from a blurred copy that only averages non-ink pixels: printed screentone
            // turns into flat grey before re-screening, and black areas don't darken their surroundings.
            const paperOnly = new Float32Array(w*h), weight = new Float32Array(w*h);
            for (let i = 0; i < w*h; i++) if (!ink[i]) { paperOnly[i] = gray[i]; weight[i] = 1; }
            const sum = gaussBlur(paperOnly, w, h, pitch * 0.45), share = gaussBlur(weight, w, h, pitch * 0.45), toneSrc = new Float32Array(w*h);
            const hist = new Int32Array(256);
            for (let i = 0; i < w*h; i++) {
                const v = share[i] > 0.05 ? sum[i] / share[i] : gray[i];
                toneSrc[i] = v;
                hist[v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0]++;
            }
            // The lightest areas print as paper, which also cleans up yellowed scans (O(N) 92nd percentile).
            const p92Target = Math.floor((w * h - 1) * 0.92);
            let acc = 0, p92 = 255;
            for (let b = 0; b < 256; b++) { acc += hist[b]; if (acc > p92Target) { p92 = b; break; } }
            const paper = Math.max(inkLevel + 30, Math.min(245, Math.max(180, p92)));
            const cosA = Math.SQRT1_2, sinA = Math.SQRT1_2, maxCover = 0.75;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const i = y*w+x;
                if (ink[i]) { out[i] = 1; continue; }
                let tone = Math.max(0, Math.min(1, (paper - toneSrc[i]) / (paper - inkLevel)));
                if (steps) tone = Math.round(tone * steps) / steps;
                if (tone <= 0) continue;
                const u = ((x + 0.5) * cosA + (y + 0.5) * sinA) / pitch, v = (-(x + 0.5) * sinA + (y + 0.5) * cosA) / pitch;
                const du = u - Math.floor(u) - 0.5, dv = v - Math.floor(v) - 0.5;
                if (dotArea(Math.hypot(du, dv) * pitch, pitch) < tone * maxCover) out[i] = 1;
            }
            break;
        }
        case 'softink': {
            const sigma=lab[0]/10,small=gaussBlur(gray,w,h,sigma*.5),large=gaussBlur(gray,w,h,sigma);
            for(let i=0;i<w*h;i++)out[i]=((large[i]-small[i])*2.5*(1+extra*.15)>lab[1]||gray[i]<lab[2])?1:0;
            break;
        }
        case 'animeink': {
            const sigma = lab[0]/10;
            const edgeT = lab[1];
            const shadowBoost = lab[2];
            const edges = dogEdges(gray, w, h, sigma * 0.5, sigma);
            // Add shadow regions
            // Greater depth adds shadows; zero means outlines only.
            const shadowThresh = shadowBoost * 2.5;
            for (let i = 0; i < w*h; i++) {
                const edgeVal = Math.min(255, edges[i] * (1 + extra * 0.15));
                const shadowVal = gray[i] < shadowThresh ? (shadowThresh - gray[i]) * 1.5 : 0;
                out[i] = (edgeVal + shadowVal) > edgeT ? 1 : 0;
            }
            break;
        }
        case 'manga': {
            const scale = wallScale(w, h);
            const sigma = lab[0]/10 * scale;
            const edgeT = lab[1];
            const postT = lab[2];
            let edges = dogEdges(gray, w, h, sigma * 0.4, sigma);
            edges = gaussBlur(edges, w, h, 0.5 * scale); // slight smooth for cleaner lines
            for (let i = 0; i < w*h; i++) {
                const v = Math.min(255, edges[i] * (1 + extra * 0.2));
                out[i] = v > edgeT ? 1 : 0;
            }
            // Post-threshold cleanup: remove faint residuals
            if (postT < 250) {
                const cleaned = gaussBlur(gray, w, h, sigma * 0.3);
                for (let i = 0; i < w*h; i++) {
                    if (out[i] && cleaned[i] > postT) out[i] = 0;
                }
            }
            break;
        }
        case 'lineart': {
            const s1 = lab[0]/10, s2 = lab[1]/10, t = lab[2];
            const edges = dogEdges(gray, w, h, s1, s2);
            for (let i = 0; i < w*h; i++) {
                out[i] = edges[i] * (1 + extra*0.15) > t ? 1 : 0;
            }
            break;
        }
        case 'bold': {
            const scale = wallScale(w, h), sigma = lab[0]/10 * scale, t = lab[1], widen = Math.round(lab[2] * scale);
            const edges = dogEdges(gray, w, h, sigma*0.3, sigma);
            for (let i = 0; i < w*h; i++) out[i] = edges[i] > t ? 1 : 0;
            const dilated = dilate(out, widen);
            for (let i = 0; i < w*h; i++) out[i] = dilated[i];
            break;
        }
        case 'solid': {
            const levels = lab[0], edgeT = lab[1], smooth = lab[2]/10;
            // Quantize then edge-detect the quantized result
            const step = 256 / levels;
            const quantized = new Uint8ClampedArray(w*h);
            for (let i = 0; i < w*h; i++) quantized[i] = Math.floor(gray[i]/step)*step + step/2;
            if (smooth > 0.5) { const s = gaussBlur(quantized, w, h, smooth); for(let i=0;i<w*h;i++) quantized[i]=s[i]; }
            const edges = dogEdges(quantized, w, h, 0.8, 1.5);
            for (let i = 0; i < w*h; i++) {
                const isEdge = edges[i] > edgeT;
                const isDark = gray[i] < thresh;
                out[i] = (isEdge || isDark) ? 1 : 0;
            }
            break;
        }
        case 'canny': {
            const lo = lab[0], hi = lab[1], sigma = lab[2]/10;
            const blurred = gaussBlur(gray, w, h, sigma);
            // Sobel gradients
            const gx = new Float32Array(w*h), gy = new Float32Array(w*h);
            const mag = new Float32Array(w*h);
            for (let y = 1; y < h-1; y++) for (let x = 1; x < w-1; x++) {
                const idx = y*w+x;
                gx[idx] = -blurred[(y-1)*w+x-1] + blurred[(y-1)*w+x+1]
                           -2*blurred[y*w+x-1] + 2*blurred[y*w+x+1]
                           -blurred[(y+1)*w+x-1] + blurred[(y+1)*w+x+1];
                gy[idx] = -blurred[(y-1)*w+x-1] - 2*blurred[(y-1)*w+x] - blurred[(y-1)*w+x+1]
                           +blurred[(y+1)*w+x-1] + 2*blurred[(y+1)*w+x] + blurred[(y+1)*w+x+1];
                mag[idx] = Math.sqrt(gx[idx]*gx[idx] + gy[idx]*gy[idx]);
            }
            // Non-maximum suppression
            const nms = new Float32Array(w*h);
            for (let y = 1; y < h-1; y++) for (let x = 1; x < w-1; x++) {
                const idx = y*w+x;
                const angle = Math.atan2(gy[idx], gx[idx]) * 180 / Math.PI;
                const a = ((angle % 180) + 180) % 180;
                // Compare along the gradient. y grows downwards, so 45° points down-right
                // and 135° points down-left.
                let n1=0, n2=0;
                if (a < 22.5 || a >= 157.5) { n1=mag[y*w+x-1]; n2=mag[y*w+x+1]; }
                else if (a < 67.5) { n1=mag[(y-1)*w+x-1]; n2=mag[(y+1)*w+x+1]; }
                else if (a < 112.5) { n1=mag[(y-1)*w+x]; n2=mag[(y+1)*w+x]; }
                else { n1=mag[(y-1)*w+x+1]; n2=mag[(y+1)*w+x-1]; }
                nms[idx] = (mag[idx] >= n1 && mag[idx] >= n2) ? mag[idx] : 0;
            }
            // Double threshold + hysteresis
            for (let i = 0; i < w*h; i++) out[i] = nms[i] > hi ? 1 : 0;
            // Connect weak edges: grow every strong edge through 8-connected interior pixels with nms >= lo.
            // One stack pass reaches the same result as rescanning the image until nothing changes,
            // without that approach's worst case of one full-image pass per pixel of chain length.
            const stack = [];
            for (let i = 0; i < w*h; i++) if (out[i]) stack.push(i);
            const neighbours = [-1, 1, -w, w, -w-1, -w+1, w-1, w+1];
            while (stack.length) {
                const i = stack.pop(), x = i % w, y = (i - x) / w;
                if (x < 1 || y < 1 || x >= w-1 || y >= h-1) continue;
                for (const d of neighbours) {
                    const j = i + d, jx = j % w, jy = (j - jx) / w;
                    if (out[j] || nms[j] < lo || jx < 1 || jy < 1 || jx >= w-1 || jy >= h-1) continue;
                    out[j] = 1; stack.push(j);
                }
            }
            break;
        }
        case 'xdog': {
            const s1 = lab[0]/10, s2 = lab[1]/10, phi = lab[2]/100;
            const g1 = gaussBlur(gray, w, h, s1);
            const g2 = gaussBlur(gray, w, h, s2);
            for (let i = 0; i < w*h; i++) {
                // Unit-gain high-pass response: a uniform image must stay blank.
                // Phi controls edge steepness rather than subtracting image brightness.
                const response=(g1[i]-g2[i])/255;
                const v=response>=0?1:1+Math.tanh(10*phi*response);
                out[i] = v < (0.95 - extra*0.03) ? 1 : 0;
            }
            break;
        }
        case 'sauvola': case 'wolf': {
            const {mean, std} = localStats(gray,w,h,lab[0]);
            let maxStd=1, minGray=255;
            for(let i=0;i<gray.length;i++){maxStd=Math.max(maxStd,std[i]);minGray=Math.min(minGray,gray[i]);}
            for(let i=0;i<gray.length;i++) {
                const t=preset==='sauvola'
                    ? mean[i]*(1+lab[1]/100*(std[i]/lab[2]-1))
                    : mean[i]+lab[1]/100*(std[i]/maxStd-1)*(mean[i]-minGray)+lab[2];
                out[i]=gray[i]<t?1:0;
            }
            break;
        }
        case 'hybrid': {
            const edgeW = lab[0]/100, levels = lab[1], blend = lab[2]/100;
            // Get edges
            const edges = dogEdges(gray, w, h, 1, 3);
            const edgeMask = new Uint8Array(w*h);
            for (let i=0;i<w*h;i++) edgeMask[i] = edges[i]*edgeW > 20 ? 1 : 0;
            // Get tonal
            const step = 256/levels;
            const toneMask = new Uint8Array(w*h);
            for (let i=0;i<w*h;i++) toneMask[i] = (Math.floor(gray[i]/step)+0.5)*step < thresh ? 1 : 0;
            // Blend
            for (let i=0;i<w*h;i++) {
                if (edgeMask[i]) out[i]=1;
                else if (toneMask[i] && (BAYER4[Math.floor(i/w)%4][i%w%4]+0.5)/16 < blend) out[i]=1;
            }
            break;
        }
        case 'darkart': {
            const boost = lab[0]/100, edgeT = lab[1], merge = lab[2]/100;
            // Boost shadows
            const boosted = new Uint8ClampedArray(w*h);
            for (let i=0;i<w*h;i++) {
                if (gray[i] < 128) boosted[i] = Math.max(0, gray[i] - boost * (128-gray[i]));
                else boosted[i] = gray[i];
            }
            const edges = dogEdges(boosted, w, h, 0.8, 2.5);
            for (let i=0;i<w*h;i++) {
                const edgeVal = edges[i] * (1+extra*0.1);
                const shadowVal = (128 - boosted[i]) * merge * 0.8;
                out[i] = (edgeVal + shadowVal) > edgeT ? 1 : 0;
            }
            break;
        }
        case 'floyd': case 'jjn': case 'stucki': case 'sierra': {
            const t = lab[0], spread = lab[1]/100, preBlur = lab[0+2] !== undefined ? lab[2] : 0;
            let src = gray;
            if (preBlur > 0.5) src = gaussBlur(gray, w, h, preBlur/10);
            const err = new Float32Array(src);
            // Diffusion kernels
            let kernel;
            if (preset==='floyd') kernel=[[1,0,7/16],[-1,1,3/16],[0,1,5/16],[1,1,1/16]];
            else if (preset==='jjn') kernel=[[1,0,7/48],[2,0,5/48],[-2,1,3/48],[-1,1,5/48],[0,1,7/48],[1,1,5/48],[2,1,3/48],[-2,2,1/48],[-1,2,3/48],[0,2,5/48],[1,2,3/48],[2,2,1/48]];
            else if (preset==='stucki') kernel=[[1,0,8/42],[2,0,4/42],[-2,1,2/42],[-1,1,4/42],[0,1,8/42],[1,1,4/42],[2,1,2/42],[-2,2,1/42],[-1,2,2/42],[0,2,4/42],[1,2,2/42],[2,2,1/42]];
            else kernel=[[1,0,2/4],[-1,1,1/4],[0,1,1/4]]; // Sierra Lite, total weight 1
            const serpentine = ['stucki','sierra','floyd'].includes(preset);
            for (let y = 0; y < h; y++) {
                const leftToRight = serpentine ? (y%2===0) : true;
                const xStart = leftToRight ? 0 : w-1;
                const xEnd = leftToRight ? w : -1;
                const xStep = leftToRight ? 1 : -1;
                for (let x = xStart; x !== xEnd; x += xStep) {
                    const idx = y*w+x;
                    const old = err[idx];
                    const nv = old < t ? 0 : 255;
                    out[idx] = nv < 128 ? 1 : 0;
                    const diff = (old - nv) * spread;
                    for (const [dx,dy,wgt] of kernel) {
                        const nx=x+dx*xStep, ny=y+dy;
                        if (nx>=0&&nx<w&&ny>=0&&ny<h) err[ny*w+nx] += diff * wgt;
                    }
                }
            }
            break;
        }
        case 'atkinson': {
            const t = lab[0], passes = lab[1], preBlur = lab[2];
            let src = gray;
            if (preBlur > 0.5) src = gaussBlur(gray, w, h, preBlur/10);
            const err = new Float32Array(src);
            const kernel = [[1,0,1/8],[2,0,1/8],[-1,1,1/8],[0,1,1/8],[1,1,1/8],[0,2,1/8]];
            for (let p = 0; p < passes; p++) {
                for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                    const idx = y*w+x;
                    const old = err[idx];
                    const nv = old < t ? 0 : 255;
                    if (p === passes-1) out[idx] = nv < 128 ? 1 : 0;
                    err[idx] = nv;
                    const diff = old - nv; // Atkinson only diffuses 6/8
                    for (const [dx,dy,wgt] of kernel) {
                        const nx=x+dx, ny=y+dy;
                        if (nx>=0&&nx<w&&ny>=0&&ny<h) err[ny*w+nx] += diff * wgt;
                    }
                }
            }
            break;
        }
        case 'ordered': {
            const t = lab[0], strength = lab[1]/100, preBlur = lab[2];
            let src = gray;
            if (preBlur > 0.5) src = gaussBlur(gray, w, h, preBlur/10);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const bayerVal = ((BAYER4[y%4][x%4]+0.5) / 16 - 0.5) * 255 * strength;
                out[y*w+x] = (src[y*w+x] + bayerVal) < t ? 1 : 0;
            }
            break;
        }
        case 'bayer8': {
            const t = lab[0], strength = lab[1]/100, preBlur = lab[2];
            let src = gray;
            if (preBlur > 0.5) src = gaussBlur(gray, w, h, preBlur/10);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const bayerVal = ((BAYER8[(y%8)*8+(x%8)]+0.5) / 64 - 0.5) * 255 * strength;
                out[y*w+x] = (src[y*w+x] + bayerVal) < t ? 1 : 0;
            }
            break;
        }
        case 'ign': {
            // Noise Scale and Strength both set the noise amplitude; 100% of each spans the full tone range.
            const t = lab[0], amplitude = 255 * (lab[1]/100) * (lab[2]/100);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                // Interleaved gradient noise (Jimenez 2014), centred on zero so it never shifts brightness.
                const n = fract(52.9829189 * fract(0.06711056*x + 0.00583715*y)) - 0.5;
                out[y*w+x] = (gray[y*w+x] + n * amplitude) < t ? 1 : 0;
            }
            break;
        }
        case 'bluenoise': {
            const t = lab[0], grain = lab[1]/10, amplitude = 255 * lab[2]/100;
            // Hashed value noise on a grain-sized grid, centred on zero so Strength never shifts brightness.
            const seed = 42;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const bx = Math.floor(x/grain), by = Math.floor(y/grain);
                const hash = Math.sin(bx*127.1+by*311.7+seed)*43758.5453 % 1;
                const n = Math.abs(hash) - 0.5;
                out[y*w+x] = (gray[y*w+x] + n * amplitude) < t ? 1 : 0;
            }
            break;
        }
        case 'bradley': {
            const win = lab[0], bias = lab[1]/10, postBlur = lab[2];
            const src = postBlur > 0 ? gaussBlur(gray,w,h,postBlur/10) : gray;
            const blurred = localStats(src,w,h,win).mean;
            for (let i = 0; i < w*h; i++) {
                out[i] = src[i] < blurred[i] - bias ? 1 : 0;
            }
            break;
        }
        case 'adaptive': {
            const block = lab[0], bias = lab[1]/10, smooth = lab[2]/10;
            const src = smooth > 0 ? gaussBlur(gray,w,h,smooth) : gray;
            const blurred = localStats(src,w,h,block).mean;
            for (let i = 0; i < w*h; i++) {
                out[i] = src[i] < blurred[i] * (1 + bias/100) ? 1 : 0;
            }
            break;
        }
        case 'crosshatch': {
            // Layers: both diagonals, then horizontal, then vertical.
            const layers = Math.min(4, Math.max(1, lab[1]));
            hatchTone(darknessBelow(gray, lab[2]), w, h, out, Math.max(2, lab[0]), [Math.PI/4, -Math.PI/4, 0, Math.PI/2].slice(0, layers), 0);
            break;
        }
        case 'pencil': {
            // Density sets how many stroke directions build up the shading; a slight wobble keeps lines hand-drawn.
            const layers = Math.min(4, Math.max(1, Math.ceil(lab[1] / 5)));
            hatchTone(darknessBelow(gray, lab[2]), w, h, out, Math.max(2, lab[0]), [Math.PI/6, -Math.PI/6, Math.PI/3, -Math.PI/3].slice(0, layers), 0.6);
            break;
        }
        case 'halftone': {
            const dotSpace = Math.max(3, lab[0]);
            const angle = lab[1] * Math.PI / 180;
            const t = lab[2];
            const cosA = Math.cos(angle), sinA = Math.sin(angle);
            const cx = w/2, cy = h/2;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                // Rotate coordinate
                const rx = (x-cx)*cosA + (y-cy)*sinA + cx;
                const ry = -(x-cx)*sinA + (y-cy)*cosA + cy;
                const bx = ((rx % dotSpace) + dotSpace) % dotSpace;
                const by = ((ry % dotSpace) + dotSpace) % dotSpace;
                const dx = bx - dotSpace/2, dy = by - dotSpace/2;
                const tone = Math.max(0, Math.min(1, (t + 127 - gray[y*w+x]) / 255));
                // Ink where the share of the cell inside this pixel's radius is below the tone,
                // so each cell's dot covers exactly that share and dots merge as it nears black.
                if (dotArea(Math.sqrt(dx*dx + dy*dy), dotSpace) < tone) out[y*w+x] = 1;
            }
            break;
        }
        case 'stipple': {
            // Dots sit on a grid about one dot apart; error diffusion picks which cells get one, so dots
            // stay evenly spread and keep detail. A measured coverage curve turns tone into dot density.
            const dotR = Math.max(1, lab[0]), gain = lab[1] / 50, darkness = darknessBelow(gray, lab[2]);
            const step = dotR + 1, gw = Math.ceil(w / step), gh = Math.ceil(h / step), want = new Float32Array(gw * gh);
            const curve = stippleCurve(dotR), solid = new Uint8Array(gw * gh);
            for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
                let sum = 0, n = 0;
                for (let y = cy*step; y < Math.min(h, (cy+1)*step); y++) for (let x = cx*step; x < Math.min(w, (cx+1)*step); x++) { sum += darkness[y*w+x]; n++; }
                const cover = Math.min(1, sum / n * gain), i = cy*gw+cx;
                if (cover > curve.full) { solid[i] = 1; want[i] = 1; } else want[i] = curve.density(cover);
            }
            stampStipple(want, gw, gh, step, dotR, w, h, out);
            for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) if (solid[cy*gw+cx])
                for (let y = cy*step; y < Math.min(h, (cy+1)*step); y++) for (let x = cx*step; x < Math.min(w, (cx+1)*step); x++) out[y*w+x] = 1;
            break;
        }
        case 'woodcut': {
            const spacing = Math.max(2, lab[0]), dir = lab[1] * Math.PI / 180, darkness = darknessBelow(gray, lab[2]);
            const cosD = Math.cos(dir), sinD = Math.sin(dir);
            // Engraving: lines are displaced by smoothed brightness so they bend around shapes,
            // and swell with darkness. Edge sensitivity sets how far they bend.
            const smooth = gaussBlur(gray, w, h, Math.max(2, spacing * 0.6)), bend = spacing * extra * 0.25 / 255;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const i = y*w+x, d = darkness[i];
                if (d <= 0) continue;
                let pos = ((x+0.5)*cosD + (y+0.5)*sinD + smooth[i] * bend) % spacing; if (pos < 0) pos += spacing;
                const half = d * spacing / 2;
                if (pos < half || pos > spacing - half) out[i] = 1;
            }
            break;
        }
        case 'threshold':
        default: {
            for (let i = 0; i < w*h; i++) out[i] = gray[i] < lab[0] ? 1 : 0;
            break;
        }
    }

    // Apply line weight
    if (lw > 0) {
        const d = dilate(out, lw);
        for (let i = 0; i < w*h; i++) out[i] = d[i];
    } else if (lw < 0) {
        const e = erode(out, -lw);
        for (let i = 0; i < w*h; i++) out[i] = e[i];
    }

    return out;
}


function localStats(gray,w,h,radius) {
    const stride=w+1, n=stride*(h+1), sums=new Float64Array(n), squares=new Float64Array(n);
    for(let y=1;y<=h;y++) {
        let s=0, sq=0;
        for(let x=1;x<=w;x++){const v=gray[(y-1)*w+x-1];s+=v;sq+=v*v;sums[y*stride+x]=sums[(y-1)*stride+x]+s;squares[y*stride+x]=squares[(y-1)*stride+x]+sq;}
    }
    const mean=new Float32Array(w*h), std=new Float32Array(w*h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
        const x0=Math.max(0,x-radius),y0=Math.max(0,y-radius),x1=Math.min(w,x+radius+1),y1=Math.min(h,y+radius+1);
        const a=y0*stride+x0,b=y0*stride+x1,c=y1*stride+x0,d=y1*stride+x1,area=(x1-x0)*(y1-y0),i=y*w+x;
        mean[i]=(sums[d]-sums[b]-sums[c]+sums[a])/area;
        std[i]=Math.sqrt(Math.max(0,(squares[d]-squares[b]-squares[c]+squares[a])/area-mean[i]*mean[i]));
    }
    return {mean,std};
}
const DEFAULTS={mode:'blackboard',boardsWide:7,boardsHigh:4,mapsWide:1,mapsHigh:1,mapLayout:'staircase',mapShading:'grayscale',mapPalette:'grayscale6',mapDither:'floyd',mapDitherStrength:100,mapAutoLevels:false,mapLineBoost:0,mapMaxHeight:32,mapSupport:'none',cropZoom:100,cropX:50,cropY:50,wallFacing:'north',ratioLocked:true,fitMode:'contain',preset:'manga',labVals:{},gamma:100,denoise:0,localContrast:0,whiteProtect:0,minComponent:0,gapRadius:0,holeFill:0,threshold:128,contrast:0,sharpness:0,extra:3,lineWeight:0,invert:false,smoothing:true,detailboost:false,mixOn:false,mixPreset:'threshold',mixRatio:50,mixMethod:'spatial',mixThresholdB:128,mixExtraB:5,renderMode:'mask',exportMode:'auto',flipOutput:false,planName:'blackboard-plan',quality:18};
const ranges={boardsWide:[1,200],boardsHigh:[1,200],mapsWide:[1,25],mapsHigh:[1,25],mapDitherStrength:[0,100],mapLineBoost:[0,100],mapMaxHeight:[4,256],cropZoom:[100,300],cropX:[0,100],cropY:[0,100],gamma:[50,200],denoise:[0,4],localContrast:[0,100],whiteProtect:[0,100],minComponent:[0,32],gapRadius:[0,2],holeFill:[0,32],threshold:[0,255],contrast:[0,50],sharpness:[0,10],extra:[1,10],lineWeight:[-3,3],mixRatio:[0,100],mixThresholdB:[0,255],mixExtraB:[1,10],quality:[1,112]};
function settings(raw={}) {
    if(!raw||typeof raw!=='object'||Array.isArray(raw))raw={};
    const s=JSON.parse(JSON.stringify(DEFAULTS));
    for(const k of Object.keys(s)){
        if(k==='labVals') continue;
        if(k in ranges){const v=Number(raw[k]);if(Number.isFinite(v)&&raw[k]!==undefined)s[k]=Math.max(ranges[k][0],Math.min(ranges[k][1],Math.round(v)));}
        else if(typeof s[k]==='boolean'&&typeof raw[k]==='boolean')s[k]=raw[k];
    }
    for(const [k,choices] of Object.entries({mode:['blackboard','mapart'],mapLayout:['flat','staircase'],mapShading:['binary','grayscale'],mapPalette:['concrete','wool','carpet','snow_stone','grayscale6','grayscale8'],mapDither:['floyd','atkinson','bayer8','none'],mapSupport:['none','cobblestone','glass'],wallFacing:['north','south','east','west'],fitMode:['contain','cover','stretch'],preset:Object.keys(PRESETS),mixPreset:Object.keys(PRESETS),mixMethod:['spatial','add','intersect','edgefill'],renderMode:['mask','chalk'],exportMode:['auto','mask','chalk']})) if(choices.includes(raw[k]))s[k]=raw[k];
    if(typeof raw.planName==='string')s.planName=raw.planName.slice(0,100);
    for(const [k,p] of Object.entries(PRESETS))s.labVals[k]=p.lab.map((cfg,i)=>{const v=Number(raw.labVals?.[k]?.[i]);return Number.isFinite(v)?Math.max(cfg.min,Math.min(cfg.max,Math.round(v))):cfg.def;});
    return s;
}
function preprocess(input,w,h,s) {
    let gray=new Float32Array(input);
    const gamma=s.gamma/100, contrast=1+s.contrast/50;
    for(let i=0;i<gray.length;i++) {
        let v=s.invert?255-gray[i]:gray[i];
        v=Math.pow(v/255,gamma)*255;
        gray[i]=v;
    }
    if(s.denoise)gray=medianFilter(gray,w,h,s.denoise);
    if(s.localContrast)gray=localContrast(gray,w,h,s.localContrast);
    for(let i=0;i<gray.length;i++) {
        let v=gray[i];
        if(v>200)v+=(255-v)*s.whiteProtect/100*0.5;
        gray[i]=Math.max(0,Math.min(255,(v-127.5)*contrast+127.5));
    }
    // One bounded pass prevents Sharpness and Detail boost multiplying each other.
    const sharpening=Math.min(3,s.sharpness*.2+(s.detailboost?1.5+s.extra*.15:0));
    if(sharpening)gray=unsharpMask(gray,w,h,sharpening);
    return gray;
}
function process(input,w,h,s) {
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>3200||h>3200||input.length!==w*h)throw Error('Invalid image dimensions.');
    const gray=preprocess(input,w,h,s);
    return processPrepared(gray,w,h,s);
}
function processPrepared(gray,w,h,s) {
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>3200||h>3200||gray.length!==w*h)throw Error('Invalid image dimensions.');
    let mask=renderPreset(gray,w,h,s.threshold,s.extra,s.lineWeight,s);
    if(s.mixOn){
        const bSettings={...s,preset:s.mixPreset,labVals:{...s.labVals,[s.mixPreset]:[...(s.labVals[s.mixPreset]||PRESETS[s.mixPreset].lab.map(c=>c.def))]}};
        // Scale mixThresholdB (0..255) into the secondary preset's actual Threshold range.
        const cfg=PRESETS[s.mixPreset].lab;
        cfg.forEach((v,i)=>{if(v.label==='Threshold')bSettings.labVals[s.mixPreset][i]=(v.min===0&&v.max===255)?s.mixThresholdB:Math.round(v.min+(s.mixThresholdB/255)*(v.max-v.min));});
        const b=renderPreset(gray,w,h,s.mixThresholdB,s.mixExtraB,s.lineWeight,bSettings),ratio=s.mixRatio/100;
        for(let i=0;i<mask.length;i++){
            const a=mask[i];
            if(s.mixMethod==='add')mask[i]=a|b[i];
            else if(s.mixMethod==='intersect')mask[i]=a&b[i];
            else if(s.mixMethod==='edgefill')mask[i]=a|(b[i]&&gray[i]<s.mixThresholdB?1:0);
            else mask[i]=((BAYER8[(Math.floor(i/w)%8)*8+i%w%8]+0.5)/64<ratio)?b[i]:a;
        }
    }
    if(s.minComponent)mask=removeSmallComponents(mask,w,h,s.minComponent);
    if(s.gapRadius)mask=repairGaps(mask,w,h,s.gapRadius);
    if(s.holeFill)mask=fillHoles(mask,w,h,s.holeFill);
    if(s.flipOutput)for(let i=0;i<mask.length;i++)mask[i]=1-mask[i];
    return mask;
}
function rgba(mask,w,h,mode='mask') {
    const out=new Uint8ClampedArray(w*h*4), ink=mode==='chalk'?[229,232,207]:[0,0,0],paper=mode==='chalk'?[29,39,35]:[255,255,255];
    for(let i=0;i<mask.length;i++){const c=mask[i]?ink:paper;out.set(c,i*4);out[i*4+3]=255;}
    return out;
}
function plan(mask,w,h,s) {
    if(w!==s.boardsWide*16||h!==s.boardsHigh*16||mask.length!==w*h)throw Error('Render the current dimensions before exporting.');
    const boards=[];
    for(let by=0;by<s.boardsHigh;by++)for(let bx=0;bx<s.boardsWide;bx++) {
        const rows=[];let count=0;
        for(let y=0;y<16;y++){let row='';for(let x=0;x<16;x++){const v=mask[(by*16+y)*w+bx*16+x]?1:0;row+=v;count+=v;}rows.push(row);}
        boards.push({x:bx,y:by,blackPixelCount:count,drawPixelCount:count,rows});
    }
    return {kind:'supplementaries-blackboard-plan',version:2,generator:'Blackboard Studio 9.7.0',createdAt:new Date().toISOString(),legend:{'0':'Leave this pixel white.','1':'Draw this pixel as black in Minecraft.'},output:{boardsWide:s.boardsWide,boardsHigh:s.boardsHigh,tileSize:16,preset:s.preset,threshold:s.threshold,contrast:s.contrast,sharpness:s.sharpness,extra:s.extra,fitMode:s.fitMode,invert:false,renderMode:s.renderMode,exportMode:s.exportMode,drawColor:'black',backgroundColor:'white',drawMeaning:'1 means draw; 0 means leave the background.',maskPolarity:'stable',sourceInversionIsIndependent:true,previewMatched:s.renderMode==='mask',sourceInverted:s.invert,exportFlipped:s.flipOutput,totalWidth:w,totalHeight:h},boardCount:boards.length,boards};
}
function wall(s) {
    const cfg=settings(s),{boardsWide:w,boardsHigh:h,wallFacing:facing}=cfg,block='supplementaries:blackboard',count=w*h;
    const end=facing==='east'||facing==='west'?`{X:0,Y:${h-1},Z:${w-1}}`:`{X:${w-1},Y:${h-1},Z:0}`;
    const statePosArrayList=`{blockstatemap:[{Name:"${block}",Properties:{facing:"${facing}",waterlogged:"false"}}],endpos:${end},startpos:{X:0,Y:0,Z:0},statelist:[I;${new Array(count).fill(0).join(',')}]}`;
    return {name:`blackboard-wall-${w}x${h}`,statePosArrayList,requiredItems:{[`supplementaries:Reference{ResourceKey[minecraft:item / ${block}]=${block}}`]:count}};
}
// Heuristic only: compare coarse tone and edge preservation, not perceived quality.
function score(mask,gray,w,h) {
    let error=0,blocks=0,isolated=0,filled=0;
    for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){let a=0,b=0,n=0;for(let dy=y;dy<Math.min(y+8,h);dy++)for(let dx=x;dx<Math.min(x+8,w);dx++){const i=dy*w+dx;a+=mask[i];b+=1-gray[i]/255;n++;}error+=Math.abs(a-b)/n;blocks++;}
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(mask[i]){filled++;if(!mask[i-1]&&!mask[i+1]&&!mask[i-w]&&!mask[i+w])isolated++;}}
    return 1-error/blocks-(filled?isolated/filled*0.05:0);
}
// Content-aware Telea Fast Marching inpainting with clamped gradients and harmonic seam smoothing.
// Mutates `rgba` (w*h*4 Uint8ClampedArray) only where `mask[i] !== 0`, leaving unmasked pixels untouched.
function inpaintRGBA(rgba,w,h,mask) {
    if(!rgba||!mask||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||rgba.length<w*h*4||mask.length<w*h)return rgba;
    let minX=w,minY=h,maxX=-1,maxY=-1,maskCount=0;
    for(let y=0;y<h;y++){
        const row=y*w;
        for(let x=0;x<w;x++){
            if(mask[row+x]){
                if(x<minX)minX=x;
                if(x>maxX)maxX=x;
                if(y<minY)minY=y;
                if(y>maxY)maxY=y;
                maskCount++;
            }
        }
    }
    if(!maskCount||maskCount===w*h)return rgba;
    const pad=16;
    const bx0=Math.max(0,minX-pad),by0=Math.max(0,minY-pad);
    const bx1=Math.min(w-1,maxX+pad),by1=Math.min(h-1,maxY+pad);
    const bw=bx1-bx0+1,bh=by1-by0+1,bn=bw*bh;
    const KNOWN=0,BAND=1,INSIDE=2;
    const state=new Uint8Array(bn);
    const dist=new Float32Array(bn);
    const bufR=new Float32Array(bn),bufG=new Float32Array(bn),bufB=new Float32Array(bn);
    const maskedList=new Int32Array(maskCount);
    let mLen=0;
    for(let ly=0;ly<bh;ly++){
        const gy=by0+ly,srcRow=gy*w+bx0,dstRow=ly*bw;
        for(let lx=0;lx<bw;lx++){
            const li=dstRow+lx,gi=srcRow+lx,p4=gi*4;
            bufR[li]=rgba[p4];bufG[li]=rgba[p4+1];bufB[li]=rgba[p4+2];
            if(mask[gi]){state[li]=INSIDE;dist[li]=1e9;maskedList[mLen++]=li;}
            else{state[li]=KNOWN;dist[li]=0;}
        }
    }
    // Binary min-heap storing (index, distance) pairs.
    let heapCap=Math.max(256,maskCount*2);
    let heapIdx=new Int32Array(heapCap),heapVal=new Float32Array(heapCap),heapSize=0;
    function heapPush(idx,val){
        if(heapSize>=heapCap){
            heapCap*=2;
            const ni=new Int32Array(heapCap),nv=new Float32Array(heapCap);
            ni.set(heapIdx);nv.set(heapVal);heapIdx=ni;heapVal=nv;
        }
        let i=heapSize++;
        while(i>0){
            const p=(i-1)>>1;
            if(heapVal[p]<=val)break;
            heapIdx[i]=heapIdx[p];heapVal[i]=heapVal[p];i=p;
        }
        heapIdx[i]=idx;heapVal[i]=val;
    }
    function heapPop(){
        const top=heapIdx[0];
        heapSize--;
        if(heapSize>0){
            const li=heapIdx[heapSize],lv=heapVal[heapSize];
            let i=0;
            while(true){
                let l=i*2+1,r=l+1,s=i;
                if(l<heapSize&&heapVal[l]<lv)s=l;
                if(r<heapSize&&heapVal[r]<(s===i?lv:heapVal[l]))s=r;
                if(s===i)break;
                heapIdx[i]=heapIdx[s];heapVal[i]=heapVal[s];i=s;
            }
            heapIdx[i]=li;heapVal[i]=lv;
        }
        return top;
    }
    function solveEikonal(lx,ly){
        const li=ly*bw+lx;
        let tx=1e9,ty=1e9;
        if(lx>0&&state[li-1]===KNOWN&&dist[li-1]<tx)tx=dist[li-1];
        if(lx<bw-1&&state[li+1]===KNOWN&&dist[li+1]<tx)tx=dist[li+1];
        if(ly>0&&state[li-bw]===KNOWN&&dist[li-bw]<ty)ty=dist[li-bw];
        if(ly<bh-1&&state[li+bw]===KNOWN&&dist[li+bw]<ty)ty=dist[li+bw];
        if(tx>=1e8&&ty>=1e8)return 1e9;
        if(tx>=1e8)return ty+1;
        if(ty>=1e8)return tx+1;
        const diff=tx-ty;
        if(Math.abs(diff)<1)return 0.5*(tx+ty+Math.sqrt(Math.max(0,2-diff*diff)));
        return Math.min(tx,ty)+1;
    }
    const radius=maskCount>50000?3:4,r2=radius*radius;
    function fillPixel(lx,ly){
        const li=ly*bw+lx,tp=dist[li];
        let gtx=0,gty=0;
        if(lx>0&&lx<bw-1&&state[li-1]===KNOWN&&state[li+1]===KNOWN)gtx=(dist[li+1]-dist[li-1])*0.5;
        else if(lx>0&&state[li-1]===KNOWN)gtx=tp-dist[li-1];
        else if(lx<bw-1&&state[li+1]===KNOWN)gtx=dist[li+1]-tp;
        if(ly>0&&ly<bh-1&&state[li-bw]===KNOWN&&state[li+bw]===KNOWN)gty=(dist[li+bw]-dist[li-bw])*0.5;
        else if(ly>0&&state[li-bw]===KNOWN)gty=tp-dist[li-bw];
        else if(ly<bh-1&&state[li+bw]===KNOWN)gty=dist[li+bw]-tp;
        const gtNorm=Math.hypot(gtx,gty);
        const y0=Math.max(0,ly-radius),y1=Math.min(bh-1,ly+radius);
        const x0=Math.max(0,lx-radius),x1=Math.min(bw-1,lx+radius);
        let sumW=0,sumR=0,sumG=0,sumB=0;
        let minR=255,maxR=0,minG=255,maxG=0,minB=255,maxB=0;
        for(let qy=y0;qy<=y1;qy++){
            const ry=ly-qy,ry2=ry*ry,qRow=qy*bw;
            for(let qx=x0;qx<=x1;qx++){
                const qi=qRow+qx;
                if(state[qi]!==KNOWN)continue;
                const rx=lx-qx,d2=rx*rx+ry2;
                if(!d2||d2>r2)continue;
                const d=Math.sqrt(d2);
                const dir=gtNorm>1e-5?Math.max(0.05,Math.abs(rx*gtx+ry*gty)/(d*gtNorm)):1;
                const lev=1/(1+Math.abs(tp-dist[qi]));
                const wt=dir*lev/d2;
                let qr=bufR[qi],qg=bufG[qi],qb=bufB[qi];
                if(qr<minR)minR=qr;if(qr>maxR)maxR=qr;
                if(qg<minG)minG=qg;if(qg>maxG)maxG=qg;
                if(qb<minB)minB=qb;if(qb>maxB)maxB=qb;
                let grx=0,gry=0,ggx=0,ggy=0,gbx=0,gby=0;
                if(qx>0&&qx<bw-1&&state[qi-1]===KNOWN&&state[qi+1]===KNOWN){
                    grx=(bufR[qi+1]-bufR[qi-1])*0.5;ggx=(bufG[qi+1]-bufG[qi-1])*0.5;gbx=(bufB[qi+1]-bufB[qi-1])*0.5;
                }
                if(qy>0&&qy<bh-1&&state[qi-bw]===KNOWN&&state[qi+bw]===KNOWN){
                    gry=(bufR[qi+bw]-bufR[qi-bw])*0.5;ggy=(bufG[qi+bw]-bufG[qi-bw])*0.5;gby=(bufB[qi+bw]-bufB[qi-bw])*0.5;
                }
                sumR+=wt*(qr+0.45*(grx*rx+gry*ry));
                sumG+=wt*(qg+0.45*(ggx*rx+ggy*ry));
                sumB+=wt*(qb+0.45*(gbx*rx+gby*ry));
                sumW+=wt;
            }
        }
        if(sumW>0){
            bufR[li]=Math.max(minR,Math.min(maxR,sumR/sumW));
            bufG[li]=Math.max(minG,Math.min(maxG,sumG/sumW));
            bufB[li]=Math.max(minB,Math.min(maxB,sumB/sumW));
        }
    }
    // Seed initial narrow band: masked pixels 4-adjacent to any KNOWN pixel.
    for(let k=0;k<mLen;k++){
        const li=maskedList[k],lx=li%bw,ly=(li-lx)/bw;
        if((lx>0&&state[li-1]===KNOWN)||(lx<bw-1&&state[li+1]===KNOWN)||(ly>0&&state[li-bw]===KNOWN)||(ly<bh-1&&state[li+bw]===KNOWN)){
            const t=solveEikonal(lx,ly);
            state[li]=BAND;dist[li]=t;fillPixel(lx,ly);heapPush(li,t);
        }
    }
    const nxOff=[-1,1,0,0],nyOff=[0,0,-1,1];
    while(heapSize>0){
        const li=heapPop();
        if(state[li]===KNOWN)continue;
        state[li]=KNOWN;
        const lx=li%bw,ly=(li-lx)/bw;
        for(let d=0;d<4;d++){
            const nx=lx+nxOff[d],ny=ly+nyOff[d];
            if(nx<0||nx>=bw||ny<0||ny>=bh)continue;
            const ni=ny*bw+nx;
            if(state[ni]===KNOWN)continue;
            const t=solveEikonal(nx,ny);
            if(t<dist[ni]||state[ni]===INSIDE){
                dist[ni]=t;
                if(state[ni]===INSIDE){state[ni]=BAND;fillPixel(nx,ny);}
                heapPush(ni,t);
            }
        }
    }
    // Brief harmonic smoothing strictly inside masked pixels removes central front-meeting seams.
    for(let pass=0;pass<8;pass++){
        for(let k=0;k<mLen;k++){
            const li=maskedList[k],lx=li%bw,ly=(li-lx)/bw;
            let sr=0,sg=0,sb=0,cnt=0;
            if(lx>0){sr+=bufR[li-1];sg+=bufG[li-1];sb+=bufB[li-1];cnt++;}
            if(lx<bw-1){sr+=bufR[li+1];sg+=bufG[li+1];sb+=bufB[li+1];cnt++;}
            if(ly>0){sr+=bufR[li-bw];sg+=bufG[li-bw];sb+=bufB[li-bw];cnt++;}
            if(ly<bh-1){sr+=bufR[li+bw];sg+=bufG[li+bw];sb+=bufB[li+bw];cnt++;}
            if(cnt){bufR[li]=sr/cnt;bufG[li]=sg/cnt;bufB[li]=sb/cnt;}
        }
    }
    for(let k=0;k<mLen;k++){
        const li=maskedList[k],lx=li%bw,ly=(li-lx)/bw;
        const p4=((by0+ly)*w+(bx0+lx))*4;
        rgba[p4]=Math.max(0,Math.min(255,Math.round(bufR[li])));
        rgba[p4+1]=Math.max(0,Math.min(255,Math.round(bufG[li])));
        rgba[p4+2]=Math.max(0,Math.min(255,Math.round(bufB[li])));
    }
    return rgba;
}
const api={PRESETS,DEFAULTS,settings,process,processPrepared,preprocess,renderPreset,rgba,plan,wall,score,repairGaps,localStats,medianFilter,gaussBlur,inpaintRGBA,BAYER8};
root.BlackboardEngine=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;

})(typeof globalThis!=="undefined"?globalThis:this);
