# 9.7.0

## Live Material List & 1×1 Map Art Tools
- Added a live **Materials needed** panel directly inside the **Fine-tune** tab in Map Art mode (with block shade swatches, exact counts, stacks/shulkers, total blocks pill, and one-click Copy) so you see required materials live while adjusting settings.
- Added one-click **Optimize for 1×1 map** preset (1×1 Cover, 18-shade Survival B&W valley staircase capped at 32 blocks tall, Auto-levels, contour boost, and 65% error-clamped dithering).
- Added **Crop framing** sliders (`Crop zoom` 100–300%, `Horizontal focus`, `Vertical focus`, plus `Reset`) whenever `Cover` placement is active, so wide or tall artwork can be framed cleanly onto a 1×1 (128×128) map.
- Added two expanded pure-neutral B&W palettes: **Survival B&W · 6 tones** (adds Cobbled Deepslate → 6 flat / 18 staircased shades) and **Full Neutral B&W · 8 tones** (adds Mushroom Stem + Iron Block → 8 flat / 24 staircased shades).
- Added **Dither strength** (`0–100%`), **Contour boost** (`0–100%`), and **Auto-levels (full B&W range)** controls for crisp small-map detail.
- Switching to **Map Art · 128×128** now defaults to **Cover** (no white letterboxing borders) and **18-shade Survival B&W staircase** grayscale right out of the box.
- Added an offline **✎ Erase text** tool (`E`) in the preview toolbar with **Box** and **Brush** modes, live overlay, **Undo / Clear**, project persistence, and Fast Marching Telea + harmonic content-aware inpainting (`inpaintRGBA`) to seamlessly remove copyright lines, watermarks, or stray text in both Blackboard and Map Art modes (drags can now start in the dark margin around the image).
- Fixed Building Gadgets 2 templates pasting blank in-game: restored the safe **100k-cell** default (~400 KB NBT, with selectable `50k / 100k / 200k` section sizes and a hard **240k-cell** guard below Minecraft's 1 MB `CustomPayload` packet limit), upgraded `bg2Splits` with 2D height-aware `X×Z` bisection, lowered default staircase height to **8 blocks** (and **6 blocks** for `Optimize for 1×1 map`, fitting an entire 18-shade 1×1 map in **1 BG2 paste**), switched BG2 exports to compact JSON with `<= 48`-char names, added `← / →` section steppers, fixed Map Inspector `Copy BG2 map` to respect safe splits, and fixed cramped block names in the **Materials needed** list.
- Fixed Mega Compare's isolated-pixel check to use 8-connected neighbors and a `2×2` detail scale so fine diagonal hatching beats chunky `30 px` bars.

# 9.6.0

## Monochrome Minecraft Map Art (Flat & 3D Staircase)
- Added a **Blackboard · 16×16 / Map Art · 128×128** target switch in the sidebar while keeping all Supplementaries blackboard plan and wall formats unchanged.
- Supports both **Flat (2D, 1 block tall)** and **Staircase (3D valley-compacted)** layouts using exact Minecraft Java `MapColor` neutral shades (`Concrete`, `Wool`, `Carpet`, and `Snow + Stone + Concrete`).
- Supports both **1-bit B&W** (using all 30 existing styles) and **Monochrome Grayscale** (4–5 flat shades or 12–15 staircased shades with Floyd-Steinberg, Atkinson, Bayer 8×8, or posterized quantization).
- Exact per-column feasible-interval valley staircase solver guarantees every pixel's rendered in-game shade matches the preview while keeping total Y-height minimal and strictly within the chosen cap (`16–256` blocks).
- Added offline, zero-dependency Map Art exports:
  - **Building Gadgets 2 JSON** for both flat and 3D staircased builds (exact `Cursor3D` block order, north reference row, optional under-carpet support blocks, and automatic per-map / volume-safe sections with exact `(X, Y, Z)` paste offsets).
  - **Litematica (`.litematic`)** v6 schematic and **Vanilla / Create / WorldEdit (`.nbt`)** structure files via browser `CompressionStream('gzip')`.
  - **Material list** (exact counts, stacks, and shulker boxes) and native-resolution **Map / Elevation Heightmap PNG** exports.

## Speed & Fixes
- Large-wall rendering is **2×–8× faster**: wide Gaussian blurs (`sigma ≥ 3`) route through 3-pass box blur, `removeSmallComponents` and `fillHoles` use preallocated `Int32Array` stacks without per-pixel array allocations, `repairGaps` uses separable 1D sliding-count passes, and Manga Panel's 92nd-percentile paper detection uses an O(N) 256-bin histogram instead of sorting all pixels.
- Fixed secondary style mixing (`mixThresholdB`) scaling into non-0..255 `Threshold` ranges (such as `lineart`, `bold`, and `halftone`) instead of blanking them.
- Fixed Mega compare sweeping `extra` on styles that ignore it, and guarded against an empty single-style table if a time limit triggers with mixing enabled.
- Fixed preview pointer edge clamping, draft autosave on Undo/Redo, `pagehide` bfcache worker URL revocation, empty-MIME image drop fallback, and Mega compare A/B canvas cleanup.

## UX & Cleanup
- Upgraded the tile inspector with a crisp 16×16 pixel grid + 4×4 quadrant guides, live pixel/block hover coordinates, 2D arrow-key navigation, **Next with ink** (Blackboard), and **Copy BG2 map** (Map Art).
- Added `Ctrl/⌘ + wheel` zoom, `+`/`-` shortcuts, drag-to-pan when zoomed in, cardinal **Wall facing** (`North / South / East / West`) on Building Gadgets wall exports, richer Mega compare candidate summaries, and consolidated `src/styles.css`.

# 9.5.0

- New style: **Manga Panel**, for converting existing manga, manhwa or comic art. Dark ink (lines, solid blacks, lettering) stays solid, colour and grey areas become a 45° dot screentone, and tone boundaries without a drawn line get one on their darker side. Printed screentone in the source is re-screened cleanly instead of turning into moiré, and yellowed paper prints white.
  - Ink Level: how dark something must be to stay solid black.
  - Tone Size: screentone dot spacing in pixels.
  - Tone Steps: number of flat tone levels (0 = smooth gradients).
  - Edge sensitivity (Tone & detail) controls how many extra outlines are added from colour boundaries.

# 9.4.0

## Styles
- Canny: diagonal and curved edges were being suppressed (wrong neighbours in the 45°/135° case), so outlines broke into dashes. Fixed.
- Crosshatch, Pencil, Woodcut, Stipple: only the darkest tones were drawn; faces and mid tones came out blank. Ink now follows tone across the whole range. Hatch lines thicken and layers build up as it gets darker, Woodcut lines swell and bend around shapes, Stipple spaces dots evenly. Their threshold now acts as a paper level and defaults higher (230, Pencil 235).
- Halftone: dots now grow until they merge, so black reaches 100% instead of about 60%.
- Manga and Bold: nearly blank on walls above ~400 px. Their blur sizes now scale with the wall, so they look the same at any size.

## Style search
- Clean outlines compared every candidate against default Canny, so default Canny always won with a perfect score. Outlines are now judged against edges found on a coarse grid, with penalties for specks, filled areas and hairlines. The full-size check compares different styles, and the winner gets a short line weight and cleanup pass at the real wall size.

## Speed
- Local contrast: 2–3 s per render on large walls down to ~0.1 s (box-blur approximation of the wide Gaussian).
- Line weight / Bold widening: no per-pixel allocations, same output.

# 9.3.3 — bug fixes

Plan JSON and Building Gadgets wall JSON are unchanged apart from the `generator` string; this was checked by exporting 360-board walls from 9.3.2 and 9.3.3 and comparing them.

## Fixed

1. **Grain and IGN: Strength changed brightness.** The noise was not centred, so on mid grey, strength 10 gave 100% ink and strength 100 gave 0%, and light greys rendered blank at almost every setting. Noise is now centred on zero, so Strength changes only the texture.
2. **IGN drew horizontal streaks.** It now uses the standard interleaved gradient noise formula.
3. **Ordered and noise dithers lost shadows and highlights by default.** Bayer, Bayer 8×8, IGN and Grain defaulted to 55–60% strength, which turned dark greys solid black and light greys solid white (dark grey: 94% ink instead of 75%). Defaults are now 100%, which reproduces every grey level. Saved projects keep their stored values. Lower Strength for a punchier, higher-contrast look.
4. **Denoise was slow at large sizes.** Radius 4 took about 4.8 s on a 1600 × 1600 wall; it now takes about 0.5 s, with identical output.
5. **Canny could take tens of seconds.** Edge linking rescanned the whole image until nothing changed. On images with long faint edges this took 24.6 s at 1600 × 1600; it now takes 0.35 s, with identical output. Style search's Clean outlines goal also uses Canny.
6. **Zoom menu text was cut off** ("Fit · smoot"). The menu now sizes to its longest option.

## Project

- `src/` now matches the shipped HTML. The previous bundle's sources built 9.0, so running `build.py` would have overwritten 9.3.2.
- `build.py` inlines all seven source files in one pass and checks that every template token is present.
- Tests updated for 9.3.2 and extended to 68: format locks for plan and wall JSON, dither tone fidelity, median and Canny equivalence, Canny worst-case time, style search.

# 9.1 – 9.3.2 (reconstructed from the 9.3.2 build; original notes were not included)

- Added **Soft Ink** (29 styles).
- Added **Mega compare**: ranks styles, tunes the best one, optionally explores two-style mixes, rechecks finalists at full wall size, with goals (balanced, tonal fidelity, less noise, clean outlines), a draw-pixel budget, and an A/B preview.
- Added optional local recovery drafts (IndexedDB) and a pixel-exact "Fit · pixels" zoom.
- Wall JSON switched to the Building Gadgets `statePosArrayList` template format.
- XDoG: a uniform image now stays blank; Phi controls edge steepness. Anime Ink: Shadow Depth 0 now means outlines only. Sharpness and Detail boost combine into one bounded pass, and small texture is no longer amplified into ink.

# 9.0 — renewal of the supplied v8.5 project

## Functional defects fixed

1. **Image loading could crash.** The old `loadImage()` accessed `btnAuto` and `btnDeep`, which did not exist in its HTML. Top-level event registration also crashed on those missing elements, preventing the remaining initialization. The rebuilt controller only binds existing or explicitly created elements.
2. **Undo and Redo were placeholders.** They rerendered without restoring state. A bounded settings history now restores dimensions, controls, per-preset values, mixing, and export choices.
3. **Preset reset overwrote its own defaults.** The former slider configurator saved the visible values over freshly reset data. State now owns the values and the UI only reflects them.
4. **Contain/cover source rectangles were wrong.** Contain cropped content, while cover could read outside the source. Drawing now uses the minimum or maximum scale with centered destination placement.
5. **Fit zoom distorted images.** Setting both CSS axes to 100% ignored aspect ratio. Both now use the same computed scale.
6. **Compare at 100% could request a zero-width image region.** The new comparison code safely supports both endpoints and applies zoom and optional grid consistently.
7. **PNG export captured the preview canvas.** That included source view, split comparison, and grid lines. A separate export canvas now uses only the completed mask and selected PNG palette.
8. **Mask polarity disagreed with labels.** The old mask preview drew mask `1` as white while JSON described it as black; source inversion could introduce another export flip. Mask `1` consistently means black ink, with explicit source inversion and final output flipping.
9. **Mix controls were largely unwired and absent from the render pipeline.** Both styles now render and combine before cleanup.
10. **Gap repair did nothing.** Intersecting a dilation with the original mask returned the original. It now uses morphological closing.
11. **Detail boost referenced an undefined `extra`.** It now reads the validated setting.
12. **Sauvola squared values were clipped to eight bits.** Float64 summed-area statistics retain the necessary precision for mean and variance. Wolf also uses local mean/standard deviation and image minimum rather than subtracting effectively equivalent blurred signals.
13. **Subpixel Gaussian sigmas were ignored.** Blur now supports positive fractional sigma and uses floating-point intermediate values.
14. **Dithering had numerical defects.** Floyd–Steinberg diagonal weights and reverse-row diffusion directions are corrected. Sierra Lite weights sum to one. Atkinson no longer multiplies already weighted diffusion by an extra 0.25. Bayer 8 has all 64 unique ranks and ordered thresholds are centered.
15. **Some style parameters did nothing.** Threshold uses its own lab slider; Bradley post-blur, Adaptive smoothing, Hybrid tone levels/blend, and Halftone threshold now contribute. Unused style fields and irrelevant global controls are hidden. Bold no longer applies line weight twice.
16. **Gallery thumbnails showed only the first board.** The new gallery renders the whole fitted image at a bounded preview size with the same processing pipeline.
17. **Dimensions could exceed bounds through the linked axis.** Both axes are now clamped, including imported values; malformed image/project files produce visible errors.
18. **Long work blocked the UI or could become stale.** Workers are cancellable; newer renders invalidate older jobs; changing conversion settings cancels an in-progress suggestion. Exports wait for the current render.

## Intentional changes

- Replaced the original extremely long settings column with a staged source/wall/style sidebar and a separate inspector.
- Replaced nonfunctional Smart Crop with accurate, explicit Contain/Cover/Stretch modes. No semantic crop detection is claimed.
- Consolidated duplicate despeckle and one-pixel repair toggles into island-removal and gap-radius controls.
- Replaced ambiguous raw/WYSIWYG export polarity with consistent mask semantics and an explicit final pixel flip.
- Replaced the old optimizer with a small, cancellable tone-similarity search. It samples the image and refines style parameters; it does not claim globally optimal settings.
- Kept all 28 preset keys, but renamed the approximate `bluenoise` display name to Grain.
- Preserved the old plan and wall structures; labelled external game compatibility as unverified.
- Added an embedded landscape sample drawn locally with Canvas, project persistence through downloads, and an untouched original-file backup.

## Validation boundary

Automated tests cover processing, worker messages, and controller behavior under an emulated DOM. No real-browser screenshot/layout check or in-game import was possible here. See README.md for repeatable tests and the remaining manual checklist.
