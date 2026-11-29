# Dragon Fruit auto-farm macro (Roblox, Windows)

Plants Dragon Fruit on your farming plot over and over:

1. presses **Y** until the bottom line says *Press [H] to Plant **Dragon Fruit***
2. presses **H** to plant
3. finds the seed cube on screen and drags it into the middle of the pot
4. clicks every mound, then presses **Space** to cover
5. waits 5:20 for the plant to grow
6. harvests (by default: holds **E**; see [Harvesting](#harvesting))
7. starts again

It reads the screen to find the seed cube, so it does not matter where the cube spawns.

## Setup (once)

1. Install Python 3.10 or newer from <https://www.python.org/downloads/>. In the installer, tick **Add python.exe to PATH**.
2. Download this folder (`roblox-dragonfruit-macro`).
3. Double-click **`install.bat`**. It installs `mss`, `numpy` and `opencv-python`.

## In the game

- Play **fullscreen** (F11) or maximised. It was tuned at 1920×1080; other sizes are rescaled.
- **Turn click-to-move OFF.** You don't need it: your character stays in one place. With it on, a missed click on the ground makes your character walk off the spot.
- Stand next to a free plot tile so the white placement square is shown and the bottom line reads *Press [H] to Plant … | Hold [G] to Pack Up* (like when you plant by hand).
- Don't move the camera or the character while it runs.

## Running

1. Double-click **`start.bat`**.
2. Click into Roblox and press **F6** to start.
3. **F6** pauses and resumes. **F8** quits.

If you click out of Roblox, the macro waits until Roblox is the active window again, so it never types into other windows.

## First run: check each part

Open a terminal in this folder and run these one at a time (or add the option after `start.bat`):

| Command | What it checks |
|---|---|
| `start.bat --test` | Press **H** in game first so the planting close-up is open, then run this and switch back to Roblox within 3 s. It saves `debug_….png` here: the seed cube should be circled with an arrow into the pot and yellow dots over the soil (the mound clicks). In the world view it prints whether it can read *Dragon Fruit*. |
| `start.bat --plant-once` | Plants one Dragon Fruit and stops. |
| `start.bat --harvest` | Runs only the harvest steps. |
| `start.bat --where` | Shows the mouse position as `("click", x, y)`, for a click-based harvest. |

## Harvesting

I couldn't tell from the screenshots how a grown Dragon Fruit is collected, so the harvest is a short list of steps at the top of `dragonfruit_macro.py`:

```python
HARVEST_STEPS = [
    ("hold", "e", 1.5),
    ("wait", 1.5),
]
```

Change it to match the game, for example:

```python
HARVEST_STEPS = [("hold", "g", 2.5), ("wait", 1.5)]      # pack the pot up with G
HARVEST_STEPS = [("click", 990, 580), ("wait", 1.5)]     # click the plant (numbers from --where)
```

If harvesting means packing the pot up, set `HARVEST_ON_FAIL = False`. Otherwise a failed planting attempt could pack up a pot that is still growing.

## Settings

All settings are at the top of `dragonfruit_macro.py`:

- `GROW_SECONDS`: grow time (5:20 for Dragon Fruit).
- `CHECK_SEED_NAME`: set to `False` if you would rather select the seed yourself.
- `SEED_HUE_RANGES`: the seed cube's colour. The default finds red to pink cubes. If `--test` can't find the cube, it prints the colour it sees at the cube; put that hue in here.
- `MOUND_AREA`, `MOUND_COLS`, `MOUND_ROWS`: the click grid for the mounds.

## Troubleshooting

| Problem | Fix |
|---|---|
| "no Dragon Fruit seed in the seed bar" | You're out of Dragon Fruit seeds, or the prompt line isn't showing (stand on a free tile). Or set `CHECK_SEED_NAME = False`. |
| "planting close-up did not open" | The tile is taken (harvest it first), you have no pots left, or the seed bar isn't open. |
| "could not find the seed cube" | Run `--test` with the close-up open and adjust `SEED_HUE_RANGES` using the colour it prints. |
| Clicks or drags do nothing | Use fullscreen Roblox, and try running `start.bat` as administrator (right-click it). |

Some Roblox games ban macros, so check the game's rules. Use this at your own risk.
