#!/usr/bin/env python3
"""
Dragon Fruit auto-farm macro for the farming plot (Roblox, Windows).

Stand next to your pot and start it. It reads the line at the bottom of the screen
and does what the game asks for, over and over:

    "Press [H] to Harvest ..."           -> H, click every fruit, Space (Pick)
    "Press [H] to Plant Dragon Fruit"    -> H, drag the seed into the pot, click every mound, Space (Cover)
    "Press [H] to Plant <another seed>"  -> Y (next seed) until it says Dragon Fruit
    nothing (the plant is growing)       -> wait

Hotkeys (work while Roblox is focused):
    F6  start / pause
    F8  quit

Commands:
    python dragonfruit_macro.py              run the macro (press F6 in Roblox to start)
    python dragonfruit_macro.py --once       do one plant or one harvest, then exit
    python dragonfruit_macro.py --test       after 3 s, screenshot Roblox and save a debug picture
    python dragonfruit_macro.py --test-image shot.png   check the detection on a saved screenshot
"""

import argparse
import os
import sys
import time

import cv2
import numpy as np

# =============================================================================
# SETTINGS - change these if something does not match your game
# =============================================================================

GROW_SECONDS = 5 * 60 + 20      # Dragon Fruit grows in 5:20

ACTION_KEY = "h"                # "Press [H] to Plant / Harvest ..."
NEXT_SEED_KEY = "y"             # "[Y] Next seed"
SPACE_KEY = "space"             # "Space Cover" (planting) and "Space Pick" (harvest)
CLOSE_KEY = "backspace"         # "Backspace Close"
ROTATE_KEY = "d"                # "D Rotate" (used if a fruit is hidden behind the plant)

SEED_CYCLE_MAX = 10             # Y presses before deciding there is no Dragon Fruit seed
MAX_FAILS_IN_A_ROW = 5          # after this many failed tries the macro pauses (F6 to resume)

# How sure the text reader must be (0..1). Lower = less strict.
TEXT_THRESHOLD = {"harvest": 0.60, "plant": 0.72, "dragon_fruit": 0.60}

# Colours, OpenCV HSV (hue 0-179). --test prints the colour it sees if something is not found.
SEED_HUE_RANGES = [(0, 9), (145, 179)]      # seed cube in the planting close-up: red to pink
SEED_SAT_RANGE = (70, 215)                  # the orange pot is above 215, so it is ignored
SEED_MIN_VALUE = 90
SEED_MIN_AREA = 1200                        # pixels at 1080p
FRUIT_HUE_RANGES = [(0, 3), (155, 179)]     # ripe Dragon Fruit: pink
FRUIT_SAT_RANGE = (110, 215)
FRUIT_MIN_VALUE = 140
FRUIT_MIN_AREA = 800

# Positions below are in 1920x1080 screen coordinates of the close-ups.
# They are rescaled automatically for other window sizes.
POT_DROP_POINT = (960, 618)                 # middle of the pot (the lighter square)
MOUND_AREA = (830, 528, 1100, 708)          # where the 4 mounds can be (left, top, right, bottom)
MOUND_COLS, MOUND_ROWS = 6, 4               # click grid over MOUND_AREA
MOUND_PASSES = 3
FRUIT_AREA = (560, 200, 1360, 900)          # where fruits are looked for in the harvest close-up
HARVEST_ROUNDS = 4
CLICK_DELAY = 0.05                          # seconds between mound clicks
FRUIT_CLICK_DELAY = 0.25                    # seconds between fruit clicks

# =============================================================================
# Internals
# =============================================================================

REF_W, REF_H = 1920, 1080
HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATE_DIR = os.path.join(HERE, "templates")
TEMPLATE_NAMES = ("harvest", "plant", "dragon_fruit")
TEXT_SCALES = np.arange(0.70, 1.50, 0.02)   # the prompt text is resized to fit its line

# Close-up regions (1920x1080 coordinates). The pot is bright orange in both close-ups,
# but sits a bit differently, which tells them apart.
PLANT_FRONT = (800, 770, 1110, 860)
PLANT_LEFT_RIM = (770, 500, 800, 740)
HARVEST_FRONT = (830, 800, 1090, 880)
HARVEST_BOTTOM = (850, 860, 1070, 880)
CLOSEUP_BOX = (770, 500, 1110, 880)         # union of the four above (fast partial grab)
POT_BOX = (755, 475, 1175, 875)             # the seed is never searched for inside the pot
DROP_ZONE = (900, 580, 1020, 655)           # the lighter square shown before the seed is in


def log(msg):
    print(time.strftime("[%H:%M:%S] ") + msg, flush=True)


class Stop(Exception):
    pass


# ----------------------------------------------------------------------------- geometry

class Geo:
    """Client area of the Roblox window. The 3D view scales with the window height
    and stays centred, so 1920x1080 positions are mapped around the centre."""

    def __init__(self, left, top, width, height):
        self.left, self.top, self.w, self.h = int(left), int(top), int(width), int(height)
        self.s = self.h / REF_H

    def pt(self, x, y):
        """1920x1080 position -> position inside the window."""
        return (int(round(self.w / 2 + (x - REF_W / 2) * self.s)),
                int(round(self.h / 2 + (y - REF_H / 2) * self.s)))

    def rect(self, r):
        x0, y0 = self.pt(r[0], r[1])
        x1, y1 = self.pt(r[2], r[3])
        return (max(0, x0), max(0, y0), min(self.w, x1), min(self.h, y1))

    def to_screen(self, p):
        return (self.left + p[0], self.top + p[1])


# ----------------------------------------------------------------------------- vision: close-ups

def _orange_fraction(bgr):
    if bgr.size == 0:
        return 0.0
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    return float(((h >= 8) & (h <= 18) & (s >= 170) & (v >= 110)).mean())


def _sub(img, geo, r, origin):
    x0, y0, x1, y1 = geo.rect(r)
    return img[max(0, y0 - origin[1]):y1 - origin[1], max(0, x0 - origin[0]):x1 - origin[0]]


def current_view(img, geo, origin=(0, 0)):
    """"plant", "harvest" or None (normal game view).
    `origin` is the window position of img's top-left corner (for partial grabs)."""
    def frac(r):
        return _orange_fraction(_sub(img, geo, r, origin))
    left_rim = frac(PLANT_LEFT_RIM)
    if frac(PLANT_FRONT) > 0.6 and left_rim > 0.4:
        return "plant"
    if frac(HARVEST_FRONT) > 0.6 and frac(HARVEST_BOTTOM) > 0.6 and left_rim < 0.2:
        return "harvest"
    return None


def drop_zone_visible(img, geo):
    """The lighter square in the middle of the pot - shown until the seed is dropped in."""
    hsv = cv2.cvtColor(_sub(img, geo, DROP_ZONE, (0, 0)), cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    return float(((h >= 18) & (h <= 23) & (s >= 180) & (v >= 78)).mean()) > 0.5


def _color_mask(img, hue_ranges, sat_range, min_value):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    hue_ok = np.zeros(h.shape, dtype=bool)
    for lo, hi in hue_ranges:
        hue_ok |= (h >= lo) & (h <= hi)
    return hue_ok & (s >= sat_range[0]) & (s <= sat_range[1]) & (v >= min_value)


def _seed_exclusions(geo):
    s = geo.s
    return [
        (0, 0, geo.w, int(110 * s)),                      # quest bar / Roblox top bar
        (0, int(930 * s), geo.w, geo.h),                  # title + buttons at the bottom
        (0, int(470 * s), int(350 * s), int(640 * s)),    # party health bars on the left
        (int(geo.w - 320 * s), 0, geo.w, int(340 * s)),   # player list on the right
        geo.rect(POT_BOX),                                # the pot itself
    ]


def seed_mask(img, geo):
    mask = _color_mask(img, SEED_HUE_RANGES, SEED_SAT_RANGE, SEED_MIN_VALUE)
    for x0, y0, x1, y1 in _seed_exclusions(geo):
        mask[y0:y1, x0:x1] = False
    mask = mask.astype(np.uint8) * 255
    return cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))


def find_seed(img, geo):
    """Centre (x, y) of the seed cube in window coordinates, or None."""
    mask = seed_mask(img, geo)
    n, _, stats, cents = cv2.connectedComponentsWithStats(mask, connectivity=8)
    best, best_area = None, SEED_MIN_AREA * geo.s * geo.s
    for i in range(1, n):
        area = stats[i, cv2.CC_STAT_AREA]
        if area >= best_area:
            best, best_area = i, area
    if best is None:
        return None
    cx, cy = cents[best]
    return (int(cx), int(cy))


def fruit_mask(img, geo):
    mask = _color_mask(img, FRUIT_HUE_RANGES, FRUIT_SAT_RANGE, FRUIT_MIN_VALUE)
    keep = np.zeros(mask.shape, dtype=bool)
    x0, y0, x1, y1 = geo.rect(FRUIT_AREA)
    keep[y0:y1, x0:x1] = True
    mask = (mask & keep).astype(np.uint8) * 255
    return cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))


def find_fruits(img, geo):
    """One click point per fruit, deep inside the pink part (stems split fruits in two)."""
    mask = fruit_mask(img, geo)
    k = max(3, int(25 * geo.s)) | 1
    groups = cv2.dilate(mask, np.ones((k, k), np.uint8))
    n, labels = cv2.connectedComponents(groups, connectivity=8)
    dist = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    pts = []
    for i in range(1, n):
        inside = labels == i
        if int(((mask > 0) & inside).sum()) < FRUIT_MIN_AREA * geo.s * geo.s:
            continue
        d = np.where(inside, dist, 0)
        y, x = np.unravel_index(int(np.argmax(d)), d.shape)
        pts.append((int(x), int(y)))
    return pts


def mound_points(geo):
    x0, y0, x1, y1 = MOUND_AREA
    pts = []
    for row in range(MOUND_ROWS):
        y = y0 + (y1 - y0) * row / max(1, MOUND_ROWS - 1)
        xs = [x0 + (x1 - x0) * c / max(1, MOUND_COLS - 1) for c in range(MOUND_COLS)]
        if row % 2:
            xs.reverse()                         # snake order = shorter mouse travel
        pts += [geo.pt(x, y) for x in xs]
    return pts


# ----------------------------------------------------------------------------- vision: prompt text

def _gray(bgr):
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)


_template_cache = {}


def _templates(geo):
    key = round(geo.s, 3)
    if key not in _template_cache:
        out = {}
        for name in TEMPLATE_NAMES:
            path = os.path.join(TEMPLATE_DIR, name + ".png")
            t = cv2.imread(path)
            if t is None:
                sys.exit("Missing %s - keep the templates folder next to this script." % path)
            out[name] = []
            for f in TEXT_SCALES:
                sc = f * geo.s
                interp = cv2.INTER_AREA if sc < 1 else cv2.INTER_LINEAR
                out[name].append(_gray(cv2.resize(t, None, fx=sc, fy=sc, interpolation=interp)))
        _template_cache[key] = out
    return _template_cache[key]


def prompt_scores(img, geo):
    """How well each word matches the bottom prompt line (0..1)."""
    region = _gray(img[int(geo.h * 0.86):, int(geo.w * 0.2):int(geo.w * 0.8)])
    scores = {}
    for name, temps in _templates(geo).items():
        best = 0.0
        for t in temps:
            if t.shape[0] < 6 or t.shape[0] >= region.shape[0] or t.shape[1] >= region.shape[1]:
                continue
            r = cv2.matchTemplate(region, t, cv2.TM_CCOEFF_NORMED)
            r = np.nan_to_num(r, nan=0.0, posinf=0.0, neginf=0.0)
            r[r > 1.0001] = 0.0                  # flat areas can give bogus values
            best = max(best, float(r.max()))
        scores[name] = best
    return scores


def read_prompt(img, geo):
    """"harvest", "plant_dragon", "plant_other" or "none", plus the raw scores."""
    sc = prompt_scores(img, geo)
    if sc["harvest"] >= TEXT_THRESHOLD["harvest"]:
        state = "harvest"
    elif sc["plant"] >= TEXT_THRESHOLD["plant"]:
        state = "plant_dragon" if sc["dragon_fruit"] >= TEXT_THRESHOLD["dragon_fruit"] else "plant_other"
    else:
        state = "none"
    return state, sc


# ----------------------------------------------------------------------------- Windows input

IS_WIN = sys.platform == "win32"
VK_F6, VK_F8 = 0x75, 0x77               # start/pause, quit

if IS_WIN:
    import ctypes
    from ctypes import wintypes

    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except Exception:
        try:
            ctypes.windll.user32.SetProcessDPIAware()
        except Exception:
            pass

    user32 = ctypes.WinDLL("user32", use_last_error=True)
    user32.VkKeyScanW.restype = ctypes.c_short
    user32.GetAsyncKeyState.restype = ctypes.c_short
    user32.FindWindowW.restype = wintypes.HWND
    user32.GetForegroundWindow.restype = wintypes.HWND
    for _fn in ("IsWindowVisible", "IsIconic"):
        getattr(user32, _fn).argtypes = [wintypes.HWND]
    user32.GetClientRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
    user32.ClientToScreen.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.POINT)]

    ULONG_PTR = ctypes.c_size_t

    class MOUSEINPUT(ctypes.Structure):
        _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG), ("mouseData", wintypes.DWORD),
                    ("dwFlags", wintypes.DWORD), ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]

    class KEYBDINPUT(ctypes.Structure):
        _fields_ = [("wVk", wintypes.WORD), ("wScan", wintypes.WORD), ("dwFlags", wintypes.DWORD),
                    ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]

    class HARDWAREINPUT(ctypes.Structure):
        _fields_ = [("uMsg", wintypes.DWORD), ("wParamL", wintypes.WORD), ("wParamH", wintypes.WORD)]

    class _INPUTUNION(ctypes.Union):
        _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT), ("hi", HARDWAREINPUT)]

    class INPUT(ctypes.Structure):
        _anonymous_ = ("u",)
        _fields_ = [("type", wintypes.DWORD), ("u", _INPUTUNION)]

    INPUT_MOUSE, INPUT_KEYBOARD = 0, 1
    KEYEVENTF_KEYUP, KEYEVENTF_SCANCODE = 0x0002, 0x0008
    MOUSEEVENTF_MOVE, MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP = 0x0001, 0x0002, 0x0004
    MOUSEEVENTF_VIRTUALDESK, MOUSEEVENTF_ABSOLUTE = 0x4000, 0x8000

    SPECIAL_VK = {"space": 0x20, "backspace": 0x08, "enter": 0x0D, "esc": 0x1B, "tab": 0x09,
                  "shift": 0x10, "ctrl": 0x11, "alt": 0x12}

    def _send(inp):
        user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))

    def _scan(key):
        k = key.lower()
        if k in SPECIAL_VK:
            vk = SPECIAL_VK[k]
        elif len(k) == 1:
            r = user32.VkKeyScanW(ord(k))
            if r == -1:
                raise ValueError("unknown key: %r" % key)
            vk = r & 0xFF
        else:
            raise ValueError("unknown key: %r" % key)
        return user32.MapVirtualKeyW(vk, 0)

    def key_down(key):
        inp = INPUT(type=INPUT_KEYBOARD)
        inp.ki = KEYBDINPUT(0, _scan(key), KEYEVENTF_SCANCODE, 0, 0)
        _send(inp)

    def key_up(key):
        inp = INPUT(type=INPUT_KEYBOARD)
        inp.ki = KEYBDINPUT(0, _scan(key), KEYEVENTF_SCANCODE | KEYEVENTF_KEYUP, 0, 0)
        _send(inp)

    def _mouse(dx, dy, flags):
        inp = INPUT(type=INPUT_MOUSE)
        inp.mi = MOUSEINPUT(dx, dy, 0, flags, 0, 0)
        _send(inp)

    def mouse_move(x, y):
        vx, vy = user32.GetSystemMetrics(76), user32.GetSystemMetrics(77)
        vw, vh = user32.GetSystemMetrics(78), user32.GetSystemMetrics(79)
        nx = int(round((x - vx) * 65535 / max(1, vw - 1)))
        ny = int(round((y - vy) * 65535 / max(1, vh - 1)))
        _mouse(nx, ny, MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK)

    def mouse_nudge():
        # Roblox sometimes ignores a jump-only move; a tiny relative move makes it notice.
        _mouse(1, 0, MOUSEEVENTF_MOVE)
        _mouse(-1, 0, MOUSEEVENTF_MOVE)

    def mouse_down():
        _mouse(0, 0, MOUSEEVENTF_LEFTDOWN)

    def mouse_up():
        _mouse(0, 0, MOUSEEVENTF_LEFTUP)

    def key_pressed(vk):
        return bool(user32.GetAsyncKeyState(vk) & 0x8000)

    def find_roblox_window():
        hwnd = user32.FindWindowW(None, "Roblox")
        if not hwnd or not user32.IsWindowVisible(hwnd) or user32.IsIconic(hwnd):
            return None, None
        rc = wintypes.RECT()
        user32.GetClientRect(hwnd, ctypes.byref(rc))
        p = wintypes.POINT(0, 0)
        user32.ClientToScreen(hwnd, ctypes.byref(p))
        if rc.right < 200 or rc.bottom < 200:
            return None, None
        return hwnd, Geo(p.x, p.y, rc.right, rc.bottom)

    def roblox_focused(hwnd):
        return hwnd is None or user32.GetForegroundWindow() == hwnd


def tap(key, hold=0.06):
    key_down(key)
    time.sleep(hold)
    key_up(key)


def click(x, y):
    mouse_move(x, y)
    mouse_nudge()
    time.sleep(0.035)
    mouse_down()
    time.sleep(0.04)
    mouse_up()


def drag(p0, p1, steps=24, step_time=0.012):
    mouse_move(*p0)
    mouse_nudge()
    time.sleep(0.12)
    mouse_down()
    time.sleep(0.15)
    for i in range(1, steps + 1):
        t = i / steps
        mouse_move(int(p0[0] + (p1[0] - p0[0]) * t), int(p0[1] + (p1[1] - p0[1]) * t))
        time.sleep(step_time)
    mouse_nudge()
    time.sleep(0.15)
    mouse_up()


# ----------------------------------------------------------------------------- screen capture

class Screen:
    def __init__(self):
        import mss
        self.sct = mss.mss()
        self.hwnd = None
        self.geo = None
        self.refresh()

    def refresh(self):
        hwnd, geo = find_roblox_window()
        if geo is None:
            m = self.sct.monitors[1]
            geo = Geo(m["left"], m["top"], m["width"], m["height"])
            if self.hwnd is not None or self.geo is None:
                log("Roblox window not found - using the whole main monitor.")
        self.hwnd, self.geo = hwnd, geo
        return geo

    def grab(self, rect=None):
        """Screenshot of the window (or of a rect inside it) as a BGR array."""
        g = self.geo
        x0, y0, x1, y1 = rect if rect else (0, 0, g.w, g.h)
        shot = self.sct.grab({"left": g.left + x0, "top": g.top + y0,
                              "width": max(1, x1 - x0), "height": max(1, y1 - y0)})
        return np.ascontiguousarray(np.asarray(shot)[..., :3])

    def view(self):
        r = self.geo.rect(CLOSEUP_BOX)
        return current_view(self.grab(r), self.geo, origin=(r[0], r[1]))


# ----------------------------------------------------------------------------- control (hotkeys, pause)

class Control:
    def __init__(self, screen, running=False):
        self.screen = screen
        self.running = running
        self._f6 = self._f8 = False
        self._focus_warned = False

    def poll(self):
        f6, f8 = key_pressed(VK_F6), key_pressed(VK_F8)
        if f8 and not self._f8:
            raise Stop()
        if f6 and not self._f6:
            self.running = not self.running
            log("RUNNING" if self.running else "PAUSED (F6 to continue, F8 to quit)")
        self._f6, self._f8 = f6, f8

    def ready(self):
        self.poll()
        if not self.running:
            return False
        if not roblox_focused(self.screen.hwnd):
            if not self._focus_warned:
                log("Roblox is not the active window - waiting (click into Roblox).")
                self._focus_warned = True
            return False
        self._focus_warned = False
        return True

    def sleep(self, seconds):
        """Sleep that keeps the hotkeys alive and blocks while paused / unfocused."""
        end = time.time() + seconds
        while True:
            ok = self.ready()
            if ok and time.time() >= end:
                return
            time.sleep(0.03)

    def pause(self):
        self.running = False
        log("PAUSED (F6 to continue, F8 to quit)")

    def wait_for(self, fn, timeout, interval=0.15):
        end = time.time() + timeout
        while True:
            v = fn()
            if v:
                return v
            if time.time() >= end:
                return None
            self.sleep(interval)


# ----------------------------------------------------------------------------- the farm steps

def click_mounds(ctl, scr):
    pts = mound_points(scr.geo)
    for _ in range(MOUND_PASSES):
        for p in pts:
            ctl.sleep(0)
            if scr.view() != "plant":
                return True
            click(*scr.geo.to_screen(p))
            time.sleep(CLICK_DELAY)
        if scr.view() != "plant":
            return True
        tap(SPACE_KEY)                                   # Cover
        if ctl.wait_for(lambda: scr.view() != "plant", 2.0):
            return True
    return False


def do_plant(ctl, scr):
    """Planting close-up is open. Returns (ok, reason)."""
    geo = scr.geo
    ctl.sleep(0.4)
    img = scr.grab()
    seed = find_seed(img, geo)
    if seed is None and drop_zone_visible(img, geo):
        seed = ctl.wait_for(lambda: find_seed(scr.grab(), geo), 2.5)
        if seed is None:
            tap(CLOSE_KEY)
            return False, "could not find the seed cube (run --test while the close-up is open)"

    if seed is not None:
        target = geo.pt(*POT_DROP_POINT)
        for attempt in range(3):
            drag(geo.to_screen(seed), geo.to_screen((target[0] + attempt * 8, target[1])))
            ctl.sleep(0.8)
            img = scr.grab()
            if current_view(img, geo) != "plant":
                return True, ""
            seed = find_seed(img, geo)
            if seed is None:
                break
        else:
            tap(CLOSE_KEY)
            return False, "the seed did not go into the pot after 3 drags"
        ctl.sleep(0.4)

    if click_mounds(ctl, scr):
        return True, ""
    tap(CLOSE_KEY)
    return False, "the mounds were not finished"


def do_harvest(ctl, scr):
    """Harvest close-up is open. Returns (ok, reason)."""
    geo = scr.geo
    for rnd in range(HARVEST_ROUNDS):
        ctl.sleep(0.3)
        if scr.view() != "harvest":
            return True, ""
        for p in find_fruits(scr.grab(), geo):
            ctl.sleep(0)
            if scr.view() != "harvest":
                return True, ""
            click(*geo.to_screen(p))
            time.sleep(FRUIT_CLICK_DELAY)
        ctl.sleep(0.6)
        if scr.view() != "harvest":
            return True, ""
        left = find_fruits(scr.grab(), geo)
        if left and rnd == 0:
            continue                                     # click the ones that are left once more
        tap(SPACE_KEY)                                   # Pick
        if ctl.wait_for(lambda: scr.view() != "harvest", 2.0):
            return True, ""
        if not find_fruits(scr.grab(), geo):
            tap(ROTATE_KEY)                              # a fruit may be behind the plant
            ctl.sleep(0.8)
    tap(CLOSE_KEY)
    return False, "the harvest close-up did not finish"


def wait_grow(ctl, planted_at):
    end = planted_at + GROW_SECONDS
    last_shown = None
    while True:
        left = int(end - time.time())
        if left <= 0:
            print("\r" + " " * 40 + "\r", end="", flush=True)
            return
        if left != last_shown:
            print("\r  growing... %d:%02d left   " % (left // 60, left % 60), end="", flush=True)
            last_shown = left
        ctl.sleep(0.25)


def run(ctl, scr, once=False):
    planted_at = None
    fails = 0
    seed_presses = 0
    harvests = 0
    last_note = 0.0

    def fail(reason):
        nonlocal fails
        fails += 1
        log("Problem: %s (%d/%d)" % (reason, fails, MAX_FAILS_IN_A_ROW))
        if fails >= MAX_FAILS_IN_A_ROW:
            log("Too many problems in a row. Check the game, then press F6 to try again.")
            fails = 0
            ctl.pause()

    log("Ready. Stand next to your pot, click into Roblox and press F6. F8 quits.")
    while True:
        ctl.sleep(0)
        geo = scr.refresh()
        img = scr.grab()
        view = current_view(img, geo)

        if view == "harvest":
            ok, why = do_harvest(ctl, scr)
            if ok:
                harvests += 1
                fails, planted_at = 0, None
                log("Harvested (%d so far)." % harvests)
                if once:
                    return
            else:
                fail(why)
            ctl.sleep(1.0)
            continue

        if view == "plant":
            ok, why = do_plant(ctl, scr)
            if ok:
                fails, seed_presses = 0, 0
                planted_at = time.time()
                log("Dragon Fruit planted. Ready in %d:%02d." % divmod(GROW_SECONDS, 60))
                if once:
                    return
            else:
                fail(why)
            ctl.sleep(1.0)
            continue

        if planted_at is not None and time.time() < planted_at + GROW_SECONDS - 3:
            wait_grow(ctl, planted_at)
            continue

        state, _ = read_prompt(img, geo)
        if state in ("harvest", "plant_dragon"):
            tap(ACTION_KEY)
            want = "harvest" if state == "harvest" else "plant"
            if ctl.wait_for(lambda: scr.view() == want, 4.0):
                continue
            fail("pressed %s but the %s close-up did not open" % (ACTION_KEY.upper(), want))
            ctl.sleep(2.0)
        elif state == "plant_other":
            if seed_presses >= SEED_CYCLE_MAX:
                log("Pressed %s %d times and never saw Dragon Fruit - out of seeds?"
                    % (NEXT_SEED_KEY.upper(), seed_presses))
                seed_presses = 0
                ctl.pause()
                continue
            tap(NEXT_SEED_KEY)
            seed_presses += 1
            ctl.sleep(0.5)
        else:
            if time.time() - last_note > 60:
                log("Waiting for the Harvest/Plant prompt at the bottom of the screen...")
                last_note = time.time()
            ctl.sleep(2.0)


# ----------------------------------------------------------------------------- debug helpers

def analyse(img, geo, out_path):
    """Print what the macro sees in a screenshot and save an annotated copy."""
    dbg = img.copy()
    view = current_view(img, geo)
    print("  window size : %dx%d (scale %.2f)" % (geo.w, geo.h, geo.s))
    print("  screen      : %s" % {"plant": "PLANTING close-up", "harvest": "HARVEST close-up",
                                  None: "normal game view"}[view])
    if view is None:
        state, sc = read_prompt(img, geo)
        print("  prompt text : harvest %.2f  plant %.2f  dragon fruit %.2f  -> %s" % (
            sc["harvest"], sc["plant"], sc["dragon_fruit"],
            {"harvest": "HARVEST (press H)", "plant_dragon": "PLANT DRAGON FRUIT (press H)",
             "plant_other": "plant another seed (press Y)", "none": "nothing to do (growing?)"}[state]))
    for r in (PLANT_FRONT, PLANT_LEFT_RIM, HARVEST_FRONT, HARVEST_BOTTOM):
        x0, y0, x1, y1 = geo.rect(r)
        cv2.rectangle(dbg, (x0, y0), (x1, y1), (0, 165, 255), 1)

    def shade(mask):
        dbg[mask > 0] = (dbg[mask > 0] * 0.4 + np.array([255, 255, 0]) * 0.6).astype(np.uint8)

    def colour_at(p):
        b, g, r = img[p[1], p[0]]
        h, s, v = cv2.cvtColor(np.uint8([[[b, g, r]]]), cv2.COLOR_BGR2HSV)[0, 0]
        return "RGB(%d,%d,%d) HSV(%d,%d,%d)" % (r, g, b, h, s, v)

    if view == "plant":
        shade(seed_mask(img, geo))
        seed = find_seed(img, geo)
        if seed:
            print("  seed cube   : at %s, colour %s" % (seed, colour_at(seed)))
            cv2.circle(dbg, seed, 14, (255, 255, 0), 3)
            cv2.arrowedLine(dbg, seed, geo.pt(*POT_DROP_POINT), (255, 255, 0), 2)
        elif drop_zone_visible(img, geo):
            print("  seed cube   : NOT FOUND - check SEED_HUE_RANGES")
        else:
            print("  seed cube   : already in the pot (mound step)")
        for p in mound_points(geo):
            cv2.circle(dbg, p, 5, (0, 255, 255), -1)
    elif view == "harvest":
        shade(fruit_mask(img, geo))
        fruits = find_fruits(img, geo)
        print("  fruits      : %d found %s" % (len(fruits), fruits))
        for p in fruits:
            cv2.circle(dbg, p, 14, (255, 255, 0), 3)
    cv2.imwrite(out_path, dbg)
    print("  debug image : %s" % out_path)


def cmd_test_image(path):
    img = cv2.imread(path)
    if img is None:
        sys.exit("cannot read %s" % path)
    geo = Geo(0, 0, img.shape[1], img.shape[0])
    print(path)
    analyse(img, geo, os.path.splitext(path)[0] + "_debug.png")


def main():
    ap = argparse.ArgumentParser(description="Dragon Fruit auto-farm macro")
    ap.add_argument("--once", action="store_true", help="do one plant or one harvest, then exit")
    ap.add_argument("--test", action="store_true", help="screenshot Roblox after 3 s and save a debug picture")
    ap.add_argument("--test-image", metavar="FILE", help="analyse a saved screenshot")
    args = ap.parse_args()

    if args.test_image:
        cmd_test_image(args.test_image)
        return
    if not IS_WIN:
        sys.exit("The macro itself only runs on Windows (use --test-image elsewhere).")

    scr = Screen()
    if args.test:
        for i in (3, 2, 1):
            print("  switch to Roblox... %d" % i, flush=True)
            time.sleep(1)
        scr.refresh()
        img = scr.grab()
        out = os.path.join(HERE, "debug_%s.png" % time.strftime("%H%M%S"))
        cv2.imwrite(out.replace(".png", "_raw.png"), img)
        analyse(img, scr.geo, out)
        return

    ctl = Control(scr, running=False)
    try:
        run(ctl, scr, once=args.once)
    except Stop:
        log("Stopped (F8).")
    except KeyboardInterrupt:
        log("Stopped (Ctrl+C).")
    finally:
        try:
            mouse_up()
        except Exception:
            pass


if __name__ == "__main__":
    main()
