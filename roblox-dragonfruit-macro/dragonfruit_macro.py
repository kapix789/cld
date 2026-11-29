#!/usr/bin/env python3
"""
Dragon Fruit auto-farm macro for the farming plot (Roblox, Windows).

Loop:
    make sure "Dragon Fruit" is the selected seed (presses Y until it is)
 -> press H to plant
 -> drag the seed cube into the middle of the pot
 -> click every mound, press Space to cover
 -> wait 5:20 for it to grow
 -> harvest (see HARVEST_STEPS)
 -> repeat

Hotkeys (work while Roblox is focused):
    F6  start / pause
    F8  quit

Commands:
    python dragonfruit_macro.py              run the macro (press F6 in Roblox to start)
    python dragonfruit_macro.py --test       after 3 s, screenshot Roblox and save a debug picture
    python dragonfruit_macro.py --plant-once plant one Dragon Fruit, then exit
    python dragonfruit_macro.py --harvest    run HARVEST_STEPS once, then exit
    python dragonfruit_macro.py --where      print the mouse position (for "click" harvest steps)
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
GROW_BUFFER = 10                # extra seconds to wait before harvesting

PLANT_KEY = "h"                 # "Press [H] to Plant ..."
NEXT_SEED_KEY = "y"             # "[Y] Next seed"
COVER_KEY = "space"             # "Space  Cover"
CLOSE_KEY = "backspace"         # "Backspace  Close"

# Look for the words "Dragon Fruit" in the "Press [H] to Plant ..." line and press Y
# until they show up. Set to False if you always pick the seed yourself.
CHECK_SEED_NAME = True
SEED_CYCLE_MAX = 14             # how many times to press Y before giving up
SEED_NAME_THRESHOLD = 0.60      # 0..1, lower = less strict text match

# What to do when the fruit is ready. Each step is one of:
#   ("tap", "e")            press a key
#   ("hold", "e", 1.5)      hold a key for 1.5 s
#   ("wait", 1.0)           wait 1 s
#   ("click", 960, 540)     left-click a spot (get the numbers with --where)
# Examples:
#   harvest with the E prompt :  [("hold", "e", 1.5), ("wait", 1.5)]
#   pack the pot up with G    :  [("hold", "g", 2.5), ("wait", 1.5)]
#   click the grown plant     :  [("click", 990, 580), ("wait", 1.5)]
HARVEST_STEPS = [
    ("hold", "e", 1.5),
    ("wait", 1.5),
]

# If planting fails (spot taken / no seed), try HARVEST_STEPS before retrying.
# Turn this off if your harvest step is "pack up" and you do not want a growing pot packed up.
HARVEST_ON_FAIL = True

MAX_FAILS_IN_A_ROW = 6          # after this many failed tries the macro pauses (F6 to resume)
RETRY_WAIT = 4.0                # seconds between failed tries

# Seed cube colour in the planting close-up, OpenCV HSV (hue 0-179).
# Default: red to pink. Run --test and look at the printed colour if the seed is not found.
SEED_HUE_RANGES = [(0, 9), (145, 179)]
SEED_SAT_RANGE = (70, 215)      # the orange pot is above 215, so it is ignored
SEED_MIN_VALUE = 90
SEED_MIN_AREA = 1200            # pixels at 1080p

# Positions below are in 1920x1080 screen coordinates of the planting close-up.
# They are rescaled automatically for other window sizes.
POT_DROP_POINT = (960, 618)                 # middle of the pot (the lighter square)
MOUND_AREA = (830, 528, 1100, 708)          # where the 4 mounds can be (left, top, right, bottom)
MOUND_COLS, MOUND_ROWS = 6, 4               # click grid over MOUND_AREA
MOUND_PASSES = 3                            # grid passes before giving up
CLICK_DELAY = 0.05                          # seconds between mound clicks

# =============================================================================
# Internals
# =============================================================================

REF_W, REF_H = 1920, 1080
HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATE_PATH = os.path.join(HERE, "templates", "dragon_fruit.png")

# Regions of the planting close-up (1920x1080 coordinates)
POT_FRONT = (800, 770, 1110, 860)           # front of the pot - bright orange when the close-up is open
POT_LEFT_RIM = (770, 500, 800, 740)
POT_BOX = (755, 475, 1175, 875)             # the seed is never searched for inside the pot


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

    def to_ref(self, x, y):
        """Window position -> 1920x1080 position (inverse of pt)."""
        return (int(round(REF_W / 2 + (x - self.w / 2) / self.s)),
                int(round(REF_H / 2 + (y - self.h / 2) / self.s)))


# ----------------------------------------------------------------------------- vision

def _crop(img, r):
    x0, y0, x1, y1 = r
    return img[y0:y1, x0:x1]


def _orange_fraction(bgr):
    if bgr.size == 0:
        return 0.0
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    return float(((h >= 8) & (h <= 18) & (s >= 170) & (v >= 110)).mean())


def plant_view_open(img, geo, origin=(0, 0)):
    """True when the planting close-up (big orange pot in the middle) is on screen.
    `origin` is the window position of img's top-left corner (for partial grabs)."""
    def sub(r):
        x0, y0, x1, y1 = geo.rect(r)
        return img[y0 - origin[1]:y1 - origin[1], x0 - origin[0]:x1 - origin[0]]
    return _orange_fraction(sub(POT_FRONT)) > 0.6 and _orange_fraction(sub(POT_LEFT_RIM)) > 0.4


def plant_view_region(geo):
    """Smallest window rect that plant_view_open needs (fast partial grab)."""
    a, b = geo.rect(POT_FRONT), geo.rect(POT_LEFT_RIM)
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


def _seed_exclusions(geo):
    s = geo.s
    return [
        (0, 0, geo.w, int(110 * s)),                      # quest bar / Roblox top bar
        (0, int(930 * s), geo.w, geo.h),                  # title + buttons at the bottom
        (0, int(470 * s), int(350 * s), int(640 * s)),    # party health bars on the left
        geo.rect(POT_BOX),                                # the pot itself
    ]


def seed_mask(img, geo):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    hue_ok = np.zeros(h.shape, dtype=bool)
    for lo, hi in SEED_HUE_RANGES:
        hue_ok |= (h >= lo) & (h <= hi)
    mask = hue_ok & (s >= SEED_SAT_RANGE[0]) & (s <= SEED_SAT_RANGE[1]) & (v >= SEED_MIN_VALUE)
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


def _gray(bgr):
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)


_template = None


def load_template():
    global _template
    if _template is None and os.path.exists(TEMPLATE_PATH):
        _template = cv2.imread(TEMPLATE_PATH)
    return _template


def seed_name_score(img, geo):
    """How well "Dragon Fruit" matches the bottom prompt line (0..1)."""
    tmpl = load_template()
    if tmpl is None:
        return 1.0
    region = _gray(img[int(geo.h * 0.86):, int(geo.w * 0.2):int(geo.w * 0.8)])
    best = 0.0
    for f in (1.0, 0.95, 1.05, 0.9, 1.1):
        sc = geo.s * f
        t = _gray(cv2.resize(tmpl, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA))
        if t.shape[0] >= region.shape[0] or t.shape[1] >= region.shape[1]:
            continue
        r = cv2.matchTemplate(region, t, cv2.TM_CCOEFF_NORMED)
        r = np.nan_to_num(r, nan=0.0, posinf=0.0, neginf=0.0)
        r[r > 1.0001] = 0.0                      # flat areas can give bogus values
        best = max(best, float(r.max()))
    return best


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

    def mouse_pos():
        p = wintypes.POINT()
        user32.GetCursorPos(ctypes.byref(p))
        return p.x, p.y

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

    def plant_view_open(self):
        r = plant_view_region(self.geo)
        return plant_view_open(self.grab(r), self.geo, origin=(r[0], r[1]))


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

def select_dragon_fruit(ctl, scr):
    if not CHECK_SEED_NAME or load_template() is None:
        return True
    for i in range(SEED_CYCLE_MAX + 1):
        score = seed_name_score(scr.grab(), scr.geo)
        if score >= SEED_NAME_THRESHOLD:
            return True
        if i == 0:
            # the line can be hidden for a moment by messages like "You have 2 pots out"
            ctl.sleep(1.2)
            if seed_name_score(scr.grab(), scr.geo) >= SEED_NAME_THRESHOLD:
                return True
        tap(NEXT_SEED_KEY)
        ctl.sleep(0.5)
    return False


def click_mounds(ctl, scr):
    pts = mound_points(scr.geo)
    for _ in range(MOUND_PASSES):
        for p in pts:
            ctl.sleep(0)
            if not scr.plant_view_open():
                return True
            click(*scr.geo.to_screen(p))
            time.sleep(CLICK_DELAY)
        if not scr.plant_view_open():
            return True
        tap(COVER_KEY)
        if ctl.wait_for(lambda: not scr.plant_view_open(), 2.0):
            return True
    return False


def plant_once(ctl, scr):
    """Plant one Dragon Fruit. Returns "planted" or a reason why it did not work."""
    geo = scr.refresh()
    ctl.sleep(0)

    if scr.plant_view_open():                   # close-up left open from earlier
        tap(CLOSE_KEY)
        ctl.sleep(1.0)

    if not select_dragon_fruit(ctl, scr):
        return "no Dragon Fruit seed in the seed bar"

    tap(PLANT_KEY)
    if not ctl.wait_for(scr.plant_view_open, 4.0):
        return "planting close-up did not open (spot taken, nothing selected, or no pots?)"
    ctl.sleep(0.5)

    seed = ctl.wait_for(lambda: find_seed(scr.grab(), geo), 3.0)
    if seed is None:
        tap(CLOSE_KEY)
        return "could not find the seed cube (run --test while the close-up is open)"

    target = geo.pt(*POT_DROP_POINT)
    for attempt in range(3):
        drag(geo.to_screen(seed), geo.to_screen((target[0] + attempt * 8, target[1])))
        ctl.sleep(0.8)
        img = scr.grab()
        if not plant_view_open(img, geo):
            return "planted"                     # close-up finished on its own
        again = find_seed(img, geo)
        if again is None:
            break
        seed = again
    else:
        tap(CLOSE_KEY)
        return "the seed did not go into the pot after 3 drags"

    ctl.sleep(0.4)
    if not click_mounds(ctl, scr):
        tap(CLOSE_KEY)
        return "mounds were not finished"
    return "planted"


def harvest(ctl, scr):
    log("Harvesting...")
    scr.refresh()
    for step in HARVEST_STEPS:
        ctl.sleep(0)
        kind = step[0]
        if kind == "tap":
            tap(step[1])
        elif kind == "hold":
            key_down(step[1])
            try:
                time.sleep(step[2])
            finally:
                key_up(step[1])
        elif kind == "wait":
            ctl.sleep(step[1])
        elif kind == "click":
            click(*scr.geo.to_screen(scr.geo.pt(step[1], step[2])))
        else:
            log("Unknown harvest step: %r" % (step,))


def wait_grow(ctl, planted_at):
    end = planted_at + GROW_SECONDS + GROW_BUFFER
    last_shown = None
    while True:
        left = int(end - time.time())
        if left <= 0:
            print(flush=True)
            return
        if left != last_shown:
            print("\r  growing... %d:%02d left   " % (left // 60, left % 60), end="", flush=True)
            last_shown = left
        ctl.sleep(0.25)


def run(ctl, scr, once=False):
    fails, planted_at = 0, None
    log("Ready. Click into Roblox and press F6 to start, F8 to quit.")
    ctl.sleep(0)
    while True:
        result = plant_once(ctl, scr)
        if result == "planted":
            fails = 0
            planted_at = time.time()
            log("Dragon Fruit planted.")
            if once:
                return
            wait_grow(ctl, planted_at)
            harvest(ctl, scr)
            planted_at = None
            ctl.sleep(1.5)
            continue

        fails += 1
        log("Did not plant: %s (%d/%d)" % (result, fails, MAX_FAILS_IN_A_ROW))
        if once:
            return
        grown = planted_at is None or time.time() - planted_at >= GROW_SECONDS
        if HARVEST_ON_FAIL and grown:
            harvest(ctl, scr)
        if fails >= MAX_FAILS_IN_A_ROW:
            log("Too many failures in a row. Check the game, then press F6 to try again.")
            fails = 0
            ctl.pause()
        ctl.sleep(RETRY_WAIT)


# ----------------------------------------------------------------------------- debug helpers

def analyse(img, geo, out_path):
    """Print what the macro sees in a screenshot and save an annotated copy."""
    dbg = img.copy()
    view = plant_view_open(img, geo)
    print("  window size        : %dx%d (scale %.2f)" % (geo.w, geo.h, geo.s))
    print("  planting close-up  : %s" % ("OPEN" if view else "not open"))
    score = seed_name_score(img, geo)
    print("  'Dragon Fruit' text: score %.2f -> %s" % (
        score, "FOUND" if score >= SEED_NAME_THRESHOLD else "not found"))
    for r, col in ((POT_FRONT, (0, 165, 255)), (POT_LEFT_RIM, (0, 165, 255)), (POT_BOX, (255, 0, 255))):
        x0, y0, x1, y1 = geo.rect(r)
        cv2.rectangle(dbg, (x0, y0), (x1, y1), col, 2)
    for x0, y0, x1, y1 in _seed_exclusions(geo)[:3]:
        cv2.rectangle(dbg, (x0, y0), (x1 - 1, y1 - 1), (128, 128, 128), 1)
    if view:
        seed = find_seed(img, geo)
        if seed:
            b, g, r = img[seed[1], seed[0]]
            h, s, v = cv2.cvtColor(np.uint8([[[b, g, r]]]), cv2.COLOR_BGR2HSV)[0, 0]
            print("  seed cube          : at %s, colour RGB(%d,%d,%d) HSV(%d,%d,%d)" % (
                seed, r, g, b, h, s, v))
            cv2.circle(dbg, seed, 14, (255, 255, 0), 3)
            cv2.arrowedLine(dbg, seed, geo.pt(*POT_DROP_POINT), (255, 255, 0), 2)
        else:
            print("  seed cube          : not found (normal if it is already in the pot)")
        for p in mound_points(geo):
            cv2.circle(dbg, p, 5, (0, 255, 255), -1)
        mask = seed_mask(img, geo)
        dbg[mask > 0] = (dbg[mask > 0] * 0.4 + np.array([255, 255, 0]) * 0.6).astype(np.uint8)
    cv2.imwrite(out_path, dbg)
    print("  debug picture saved: %s" % out_path)


def cmd_test_image(path):
    img = cv2.imread(path)
    if img is None:
        sys.exit("cannot read %s" % path)
    geo = Geo(0, 0, img.shape[1], img.shape[0])
    print(path)
    analyse(img, geo, os.path.splitext(path)[0] + "_debug.png")


def countdown(sec=3):
    for i in range(sec, 0, -1):
        print("  switch to Roblox... %d" % i, flush=True)
        time.sleep(1)


def main():
    ap = argparse.ArgumentParser(description="Dragon Fruit auto-farm macro")
    ap.add_argument("--test", action="store_true", help="screenshot Roblox after 3 s and save a debug picture")
    ap.add_argument("--test-image", metavar="FILE", help="analyse a saved screenshot")
    ap.add_argument("--plant-once", action="store_true", help="plant one Dragon Fruit and exit")
    ap.add_argument("--harvest", action="store_true", help="run HARVEST_STEPS once and exit")
    ap.add_argument("--where", action="store_true", help="print the mouse position for 'click' steps")
    args = ap.parse_args()

    if args.test_image:
        cmd_test_image(args.test_image)
        return
    if not IS_WIN:
        sys.exit("The macro itself only runs on Windows (use --test-image elsewhere).")

    scr = Screen()
    if args.test:
        countdown()
        scr.refresh()
        out = os.path.join(HERE, "debug_%s.png" % time.strftime("%H%M%S"))
        cv2.imwrite(out.replace(".png", "_raw.png"), scr.grab())
        analyse(scr.grab(), scr.geo, out)
        return
    if args.where:
        print("Move the mouse over Roblox. Ctrl+C to stop.")
        try:
            while True:
                geo = scr.refresh()
                x, y = mouse_pos()
                rx, ry = geo.to_ref(x - geo.left, y - geo.top)
                print("\r  (\"click\", %d, %d)      " % (rx, ry), end="", flush=True)
                time.sleep(0.2)
        except KeyboardInterrupt:
            print()
        return

    if args.harvest:
        countdown()
        ctl = Control(scr, running=True)
        try:
            harvest(ctl, scr)
        except Stop:
            pass
        return

    ctl = Control(scr, running=False)
    try:
        if args.plant_once:
            countdown()
            ctl.running = True
        run(ctl, scr, once=args.plant_once)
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
