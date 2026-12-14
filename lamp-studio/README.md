# Lamp Studio

Standalone web app for turning animated GIFs, image sequences, or hand-drawn pixel art into **2-block-thick Minecraft Redstone Lamp animations** using **Little Big Redstone** (26.1.2 / ATM11) and **Building Gadgets 2**.

**Open the app:** https://kapix789.github.io/cld/lamp-studio/

## How it works

1. **Zero wiring mess, zero lamp bleed**: Every animated Redstone Lamp has 1 Little Big Redstone Microchip directly behind it outputting **WEAK** power (which lights only that lamp without powering neighbors). Always-ON lamps use a plain Redstone Block; always-OFF lamps stay empty.
2. **Pre-wired `.snbt` Floppy Disk programs**: Lamp Studio compiles a 1-block Clock Microchip (`Battery → Sequencer → Selector [Counter] → wireless Tags`) plus the minimum deduplicated set of pixel Floppy Disk programs (`Tag → OR/NOR/NOT → I/O [Weak]`), and bundles them into a `.zip` ready to drop into:
   ```
   <minecraft>/little_big_redstone/microchips/
   ```
3. **Color-coded Microchips for effortless stamping**: Up to 16 Floppy Disk patterns can be mapped to Little Big Redstone's 16 dyed Microchips inside the Building Gadgets 2 JSON — paste the wall in 1 click, load a disk onto any Floppy Disk, and right-click every matching color behind the wall.

## Running tests

```bash
node --test lamp-studio/tests/lbr.test.mjs
```
