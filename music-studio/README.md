# Note Block Studio

Standalone web app that converts **Standard MIDI (`.mid`)** files (or built-in songs) into a compact, zero-lag **Minecraft Note Block Music Box** powered by **Little Big Redstone (26.1.2 / ATM11)** and **Building Gadgets 2**.

**Open the app:** https://kapix789.github.io/cld/music-studio/

## How it works

1. **Zero lag, exact 20 TPS timing**: Unlike Redstone Lamps (which have a 4-tick turn-off delay), Note Blocks fire on the exact tick they receive a 1-tick pulse. Each Note Block's Microchip uses chained `Sequencer` delays (`mode: WEAK`, `auto_reset: true`) wired into an `I/O Port (WEAK)` — full polyphony, chords, bass, drums, and zero crosstalk.
2. **Zero manual tuning**: Building Gadgets 2 pastes every `minecraft:note_block` **already tuned** (`note: 0..24`) with its exact **instrument block underneath** (Oak Planks = Bass, Dirt = Harp, Emerald = Bit/Chiptune, Stone = Kick, Sand = Snare, Glass = Hi-Hat, Gold = Bell, Packed Ice = Chime, etc.).
3. **Zero manual wiring**: Drop the downloaded `.snbt` Floppy Disk programs into `<your ATM11 folder>/little_big_redstone/microchips/`, move the required logic components directly into your **regular player inventory** (not inside a Logic Array), and stamp the Controller + platform Microchips.

## Running tests

```bash
node --test music-studio/tests/music.test.mjs
```
