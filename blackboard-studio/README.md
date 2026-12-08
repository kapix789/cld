# Blackboard Studio 9.7.0

A rebuilt offline workspace for converting images into **16 × 16 Supplementaries blackboard plans** and **128 × 128 monochrome Minecraft map art** (flat 2D or valley-compacted 3D staircase).
Based on your supplied **Blackboard Converter v8.5**. The UI and application controller are new; the image engine is retained, separated, and corrected, with 30 styles plus monochrome map art support.

## Start here

Open **Blackboard-Studio.html** in a modern desktop browser. No installation, server, account, internet connection, external fonts, or runtime dependencies are required. The browser needs Canvas, Web Workers, Blob URLs, CompressionStream (for `.litematic` / `.nbt`), and native dialogs. It has been checked in Chromium opened straight from the file, at desktop and phone widths.

1. Choose **Blackboard · 16×16** or **Map Art · 128×128** at the top of the sidebar.
2. Choose, drop, or paste an image, or click **Try a sample**.
3. Set dimensions (boards or maps), or click **Optimize for 1×1 map** for a sharp 128×128 build with Cover crop zoom/pan framing. In Map Art mode, pick **Flat (2D)** or **Staircase (3D)**, **1-bit B&W (30 styles)** or **Monochrome grayscale (4–24 shades)**, and your block palette (`Concrete`, `Wool`, `Carpet`, `Snow + Stone + Concrete`, `Survival B&W · 6 tones`, or `Full Neutral B&W · 8 tones`).
4. Choose one of 30 styles (use **Manga Panel** for manga, manhwa or comic art), compare thumbnails, or run **Mega compare** with A/B preview before applying.
5. Use **Fine-tune** for style controls, live **Materials needed** counts, 1×1 grayscale tuning (`Dither strength`, `Contour boost`, `Auto-levels`), tonal adjustments, cleanup, and two-style mixing.
6. Open **Export** for blackboard plans/wall JSON/PNG, or Map Art **Building Gadgets 2 JSON** (flat & 3D staircased, whole build or auto-split sections with paste offsets), **`.litematic`**, **`.nbt`**, material lists, and map/heightmap PNGs.
7. Use **Save project** to download the source image plus all settings. **Open project** restores that `.blackboard.json` file.

Images stay on your computer; nothing is uploaded and there are no analytics. **Keep a local recovery draft** is off until you enable it; it then keeps one draft in this browser (IndexedDB), offered for restore but never loaded automatically. Otherwise, save a project before closing the tab. History retains up to 80 settings snapshots for the current source; opening another image or project starts a new history.

Built with help from AI.

## Export meaning and compatibility

- **Plan JSON (Blackboard):** retains `kind: supplementaries-blackboard-plan`, `version: 2`, output dimensions, per-board `(x, y)`, pixel counts, and sixteen 16-character binary row strings. `1` means draw black; `0` means leave white. Coordinates start at the top-left.
- **Wall JSON (Blackboard):** a Building Gadgets 2 template (`name`, `statePosArrayList`, `requiredItems`) placing one `supplementaries:blackboard` per board (default `facing: "north"`, selectable cardinal facing).
- **Map Art Building Gadgets 2 JSON:** places the full flat or 3D staircased map art in Minecraft's exact `Cursor3D` `(z, y, x)` block order, including the required north reference row (`z = 0`) and optional under-carpet support blocks. Large/tall builds can be exported as per-map or volume-safe sections with exact `(X, Y, Z)` paste offsets.
- **Map Art `.litematic` & `.nbt`:** standard Litematica v6 (`TightLongBackedIntArray`) and Vanilla/Create/WorldEdit Structure NBT files, gzip-compressed offline in the browser.
- **Inversion & Chalk:** source inversion is processed once (`invert: false` in plan metadata). **Flip final pixels** is explicit and affects both preview and export. Chalk is an alternate blackboard preview/PNG palette.

## Limits

Raster imports: PNG, JPEG, WebP, GIF, BMP, and AVIF, subject to browser decoder support; 25 MB / 32 megapixels maximum. GIFs are frozen to a static decoded frame. SVG import is intentionally excluded. Projects: 50 MB maximum. Blackboard walls: 1–200 boards per axis; Map Art: 1–25 maps per axis (up to 3,200 × 3,200 pixels). Cancel terminates the worker and restores the last completed render's settings when one exists.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl / ⌘ Z | Undo |
| Ctrl / ⌘ Shift Z or Ctrl / ⌘ Y | Redo |
| Ctrl / ⌘ S | Save project |
| G | Toggle board / map grid |
| F | Fit preview |
| + / − or Ctrl / ⌘ + Wheel | Zoom in / out |
| Drag on zoomed preview | Pan preview |
| Arrow keys (in inspector) | Navigate boards / maps |
| ? | Shortcut help |
| Enter on preview | Inspect first board / map |
| Escape | Close dialog |

## Source structure

- `src/index.html` — semantic UI template.
- `src/styles.css` — consolidated dark-glass design and responsive layout.
- `src/engine.js` — pure conversion, settings validation, palette, and blackboard export functions.
- `src/mapart.js` — monochrome Map Art engine, valley staircase height solver, Building Gadgets 2 3D templates, Litematica `.litematic`, and Vanilla `.nbt` binary writers.
- `src/search.js` — style search and scoring used by Mega compare and Suggest a style (runs in the worker).
- `src/worker.js` — render, Map Art, gallery, suggestion, and style-search jobs.
- `src/viewport.js` — preview-only zoom maths.
- `src/drafts.js` — optional local recovery draft (IndexedDB).
- `src/app.js` — source handling, history, worker lifecycle, preview, tile inspector, dialogs, and downloads.
- `build.py` — zero-dependency builder that inlines all eight source files into one HTML file.
- `tests/` — engine, Map Art, worker, and controller regression tests.
- `reference/original-v8.5.html` — untouched copy of your supplied project.

After editing `src/`, rebuild:

```sh
python3 build.py
```

## Validation

**90 automated tests** (68 engine checks, 6 Map Art & binary NBT/BG2/Litematica round-trip checks, 8 worker/search checks, and 8 controller integration checks). Separately, the built `Blackboard-Studio.html` is verified straight from `file://` in headless Chrome at desktop (1440 px) and phone (390 px) widths with zero console errors.

Run dependency-free engine, Map Art, and worker tests with Node.js:

```sh
npm run test:engine
```

For controller tests as well (tested with Node 22):

```sh
npm install
npm test
```

