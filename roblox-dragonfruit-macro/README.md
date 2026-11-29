# Dragon Fruit auto-farm macro (Roblox, Windows)

Farms Dragon Fruit in one pot, over and over. It reads the line at the bottom of the screen and does what the game asks for:

| The game shows | The macro does |
|---|---|
| *Press [H] to **Harvest** Dragon Fruit* | **H**, clicks every pink fruit, **Space** (Pick) |
| *Press [H] to **Plant Dragon Fruit*** | **H**, drags the seed cube into the middle of the pot, clicks every mound, **Space** (Cover) |
| *Press [H] to Plant* another seed (Apple, …) | **Y** (next seed) until it says Dragon Fruit |
| nothing (the plant is growing) | waits (5:20 after planting) |

It finds the seed cube, the mounds and the fruits on screen, so it doesn't matter where they appear.

## Setup (once)

1. Install Python 3.10 or newer from <https://www.python.org/downloads/>. In the installer, tick **Add python.exe to PATH**.
2. Download this folder (`roblox-dragonfruit-macro`). Keep the `templates` folder next to `dragonfruit_macro.py`.
3. Double-click **`install.bat`**. It installs `mss`, `numpy` and `opencv-python`.

## In the game

- Play **fullscreen** (F11) or maximised. It was tuned at 1920×1080; other sizes are rescaled.
- **Turn click-to-move OFF.** You don't need it: your character stays in one place. With it on, a click that misses would make your character walk away.
- Stand right next to your Dragon Fruit pot, so that pot (not your Rokaka pot) gets the white outline and the bottom line talks about it.
- Don't move the camera or the character while it runs.

## Running

1. Double-click **`start.bat`**.
2. Click into Roblox and press **F6** to start.
3. **F6** pauses and resumes. **F8** quits.

If you click out of Roblox, the macro waits until Roblox is the active window again, so it never types into other windows.

## First run: check it

| Command | What it does |
|---|---|
| `start.bat --test` | Switch back to Roblox within 3 s. It saves `debug_….png` here and prints what it sees: which screen is open, what the bottom line says, and where the seed / mounds / fruits are. Try it in the normal view, with the planting close-up open, and with the harvest close-up open. |
| `start.bat --once` | Does one harvest or one planting (whichever the game offers), then stops. |

## Settings

All settings are at the top of `dragonfruit_macro.py`:

- `GROW_SECONDS`: grow time (5:20 for Dragon Fruit).
- `TEXT_THRESHOLD`: how sure the text reader must be. `--test` prints the scores.
- `SEED_HUE_RANGES` and `FRUIT_HUE_RANGES`: colours of the seed cube and the ripe fruit. If one isn't found, `--test` prints the colour it sees. Put that hue in the range.
- `MOUND_AREA`, `MOUND_COLS`, `MOUND_ROWS`: the click grid for the mounds.

## Troubleshooting

| Message | Fix |
|---|---|
| "Pressed Y … never saw Dragon Fruit" | You're out of Dragon Fruit seeds, or the text isn't read. Check the `plant` and `dragon fruit` scores with `--test`. |
| "pressed H but the … close-up did not open" | You're not standing next to the pot, or a menu is in the way. |
| "could not find the seed cube" | Run `--test` with the planting close-up open, and adjust `SEED_HUE_RANGES` using the colour it prints. |
| "Waiting for the Harvest/Plant prompt" keeps showing | The plant is still growing, or the bottom line isn't visible (you moved, or a message covers it). |
| Clicks or drags do nothing | Use fullscreen Roblox, and try running `start.bat` as administrator (right-click it). |

Some Roblox games ban macros, so check the game's rules. Use this at your own risk.
