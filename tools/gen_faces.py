"""Model the four Matrix Falls figures and write them as maps of light: mods/matrix-falls/faces.js.

Each figure is shaded here like a small portrait (lit from the upper left), then sampled per falling
character, and its light traced as smooth contours for the glow behind them. No picture reaches the mod.

Usage: python3 -I tools/gen_faces.py mods/matrix-falls/faces.js [preview.png]     (needs Pillow)
"""
import json
import math
import random
import sys

from PIL import Image, ImageDraw, ImageFilter

W, H, S = 105, 75, 6  # the figure's box in px, and how much bigger it is modelled
COLS, ROWS = 28, 15  # characters: 3.75 x 5 px
LEVELS = 6
CX = W / 2


def along(points, y):
    """Smooth interpolation through (y, value) points; None outside them."""
    if not points[0][0] <= y <= points[-1][0]:
        return None
    for (y0, a), (y1, b) in zip(points, points[1:]):
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            return a + (b - a) * (t * t * (3 - 2 * t) * .5 + t * .5)


class Portrait:
    curls = False  # characters also in the half-dark of the hair

    def __init__(self):
        self.light = Image.new("L", (W * S, H * S))
        self.mask = Image.new("L", (W * S, H * S))
        self.d, self.m = ImageDraw.Draw(self.light), ImageDraw.Draw(self.mask)

    def pts(self, points):
        return [((CX + x) * S, y * S) for x, y in points]

    def poly(self, points, v, both=False):
        for side in ((1, -1) if both else (1,)):
            p = self.pts([(x * side, y) for x, y in points])
            self.d.polygon(p, fill=round(v * 255))
            self.m.polygon(p, fill=255)

    def oval(self, x, y, rx, ry, v):
        box = [(CX + x - rx) * S, (y - ry) * S, (CX + x + rx) * S, (y + ry) * S]
        self.d.ellipse(box, fill=round(v * 255))
        self.m.ellipse(box, fill=255)

    def line(self, points, v, w):
        self.d.line(self.pts(points), fill=round(v * 255), width=max(1, round(w * S)), joint="curve")

    def soft(self, x, y, rx, ry, v, blur):
        """Lighten (v > 0) or darken (v < 0) a soft spot."""
        spot = Image.new("L", self.light.size)
        ImageDraw.Draw(spot).ellipse([(CX + x - rx) * S, (y - ry) * S, (CX + x + rx) * S, (y + ry) * S], fill=255)
        spot = spot.filter(ImageFilter.GaussianBlur(blur * S))
        self.light = Image.composite(Image.new("L", self.light.size, 255 if v > 0 else 0), self.light,
                                     spot.point(lambda p: round(p * abs(v))))
        self.d = ImageDraw.Draw(self.light)

    def form(self, outline, base):
        """A rounded form with this half width per height, lit from the upper left."""
        px = self.light.load()
        mk = self.mask.load()
        top, bottom = outline[0][0], outline[-1][0]
        for j in range(int(top * S), min(H * S, int(bottom * S) + 1)):
            hw = along(outline, j / S)
            if not hw:
                continue
            v = (j / S - top) / (bottom - top)
            for i in range(int((CX - hw) * S), int((CX + hw) * S) + 1):
                if not 0 <= i < W * S:
                    continue
                u = max(-1, min(1, (i / S - CX) / hw))
                nz = math.sqrt(max(0, 1 - u * u))
                shade = .30 + .62 * nz - .20 * u + .10 * (.5 - v)
                px[i, j] = max(0, min(255, round(255 * base * shade)))
                mk[i, j] = 255

    def neck(self, w, base):
        self.form([(46, w), (58, w * .95), (70, w * 1.25)], base)
        self.soft(1.5, 54, w * 1.1, 4.5, -.75, 1.6)  # the chin's shadow

    def features(self, eye, base, lips=.30, nose=1.0):
        self.soft(-8.5, eye + 9, 4.5, 3, .22, 2.2)  # cheekbones
        self.soft(9, eye + 9, 4, 3, .08, 2.2)
        self.soft(-9, eye + 16, 3, 5, -.28, 2.2)  # hollows below them
        self.soft(10, eye + 15, 3.5, 6, -.42, 2.4)
        self.soft(-.4, eye + 5, 1.1 * nose, 6, .5, .8)  # nose: ridge, shaded side, nostrils
        self.soft(2.6 * nose, eye + 6, 1.0, 4.5, -.38, .8)
        self.soft(.3, eye + 11.3, 3.1 * nose, 1.0, -.75, .5)
        y = eye + 16.3
        self.soft(0, y, 6, 1.5, -.95, .45)  # mouth, the light on the lower lip, the dip under it
        self.soft(-.5, y + 2.9, 3.6, 1.1, lips, .6)
        self.soft(0, y + 5.2, 3.6, .9, -.4, .8)
        self.soft(-.8, y + 8, 3.2, 1.8, .2, 1.4)  # chin

    def sample(self):
        """How bright each character's cell is; none where much of the cell is dark (glasses, black hair)."""
        open_ = self.light.point(lambda p: 255 if p > 70 else 0).resize((COLS, ROWS), Image.BOX)
        light = self.light.filter(ImageFilter.GaussianBlur(.35 * S)).resize((COLS, ROWS), Image.BOX)
        mask = self.mask.resize((COLS, ROWS), Image.BOX)

        def cell(x, y):
            if mask.getpixel((x, y)) < 110:
                return "."
            v, lit = light.getpixel((x, y)) / 255, open_.getpixel((x, y)) / 255
            if y < ROWS - 3 and lit < .66:
                return "1" if self.curls and lit > .1 and v < .4 else "0"
            return str(round(v * LEVELS))
        return ["".join(cell(x, y) for x in range(COLS)) for y in range(ROWS)]

    def contours(self):
        """The outline, then the areas at least this bright, level by level."""
        light = self.light.filter(ImageFilter.GaussianBlur(.45 * S))
        return trace(self.mask.filter(ImageFilter.GaussianBlur(.8 * S)), 128), [
            trace(light, 255 * (k - .4) / LEVELS) for k in range(1, LEVELS + 1)]


def trace(img, at):
    """Closed loops around the pixels over `at` (marching squares), as flat lists of tenths of a px."""
    w, h = W + 2, H + 2  # one sample per px, with a dark border so that every loop closes
    small = img.resize((W, H), Image.BOX)
    v = [[small.getpixel((x - 1, y - 1)) if 0 < x <= W and 0 < y <= H else 0 for x in range(w)] for y in range(h)]
    cut = lambda a, b: (at - a) / (b - a)
    nxt = {}
    for y in range(h - 1):
        for x in range(w - 1):
            a, b, c, d = v[y][x], v[y][x + 1], v[y + 1][x + 1], v[y + 1][x]
            case = (a > at) | (b > at) << 1 | (c > at) << 2 | (d > at) << 3
            top, right, bottom, left = ("h", x, y), ("v", x + 1, y), ("h", x, y + 1), ("v", x, y)
            for s, e in {1: [(left, top)], 2: [(top, right)], 3: [(left, right)], 4: [(right, bottom)],
                         5: [(left, top), (right, bottom)], 6: [(top, bottom)], 7: [(left, bottom)], 8: [(bottom, left)],
                         9: [(bottom, top)], 10: [(top, right), (bottom, left)], 11: [(bottom, right)],
                         12: [(right, left)], 13: [(right, top)], 14: [(top, left)]}.get(case, []):
                nxt[s] = e

    def point(k):
        kind, x, y = k
        if kind == "h":
            return x + cut(v[y][x], v[y][x + 1]) - .5, y - .5
        return x - .5, y + cut(v[y][x], v[y + 1][x]) - .5

    loops = []
    while nxt:
        start, k = next(iter(nxt.items()))
        del nxt[start]
        keys = [start]
        while k != start:
            keys.append(k)
            k = nxt.pop(k)
        pts = [point(k) for k in keys]
        area = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1])) / 2
        if abs(area) < 1.2:
            continue
        half = len(pts) // 2
        pts = simplify(pts[:half + 1])[:-1] + simplify(pts[half:] + pts[:1])[:-1]
        loops.append([round(max(0, min(lim, c)) * 10) for x, y in pts for c, lim in ((x, W), (y, H))])
    return loops


def simplify(pts, tol=.16):
    """Douglas-Peucker."""
    if len(pts) < 3:
        return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    n = math.hypot(x1 - x0, y1 - y0)
    far = [abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / n if n else math.hypot(x - x0, y - y0) for x, y in pts]
    i = max(range(len(pts)), key=far.__getitem__)
    return [pts[0], pts[-1]] if far[i] < tol else simplify(pts[:i + 1], tol)[:-1] + simplify(pts[i:], tol)


def suit():
    p = Portrait()
    p.poly([(0, 60), (12, 60), (30, 66), (40, 71), (43, 75), (0, 75)], .13, True)  # suit
    p.neck(8.5, .72)
    p.poly([(-9, 61), (0, 68), (9, 61), (6, 75), (-6, 75)], .85)  # shirt, tie, lapels
    p.poly([(-2, 67), (2, 67), (3, 75), (-3, 75)], .12)
    for s in (1, -1):
        p.line([(9 * s, 60), (5 * s, 75)], .42, 1)
        p.oval(18.3 * s, 33, 2.2, 4.6, .55 if s < 0 else .38)  # ears
    p.form([(5, 7), (9, 14), (16, 17.6), (28, 18), (38, 17), (46, 13.5), (52, 9), (55.5, 4)], .98)
    p.features(29, .98)
    # hair: combed back from a high hairline
    p.poly([(-18.8, 27), (-18.6, 14), (-14, 6), (-6, 2.5), (4, 2), (13, 5), (18.6, 13), (18.8, 27), (16.6, 21),
            (13.5, 14.5), (7, 12.5), (0, 13.5), (-7, 12), (-13.5, 14.5), (-16.6, 21)], .07)
    for k in range(-5, 6):
        p.line([(k * 2.3, 12.4), (k * 2.7 + .8, 7), (k * 2.2 + 1.5, 3.6)], .30 if k < 1 else .19, .55)
    # square dark glasses with a glint
    for s in (1, -1):
        p.poly([(1.8 * s, 26), (14.8 * s, 25.4), (14.2 * s, 31.5), (11.5 * s, 34), (4.6 * s, 34), (2.2 * s, 31)], 0)
        p.line([(14 * s, 26.5), (18 * s, 28)], .02, 1)
    p.line([(-3, 26.6), (3, 26.6)], .05, 1)
    p.line([(-12, 27.6), (-8, 27.4)], .75, .8)
    p.line([(5, 27.4), (8, 27.4)], .45, .7)
    p.line([(19, 36), (19.6, 45), (15, 58)], .5, .6)  # earpiece
    return p


def curls():
    p, rnd = Portrait(), random.Random(3)
    p.curls = True
    # a mass of black curls to both sides
    for _ in range(70):
        a = rnd.uniform(math.pi * .93, math.pi * 2.07)
        p.oval(math.cos(a) * rnd.uniform(16, 36), 30 + math.sin(a) * rnd.uniform(14, 23), 7, 5.5, .02)
    for s in (1, -1):
        for y in range(28, 68, 4):
            for r in (18, 26, 34):
                if r < 34 or y < 58:
                    p.oval(s * (r + rnd.uniform(-2, 2)), y, 7, 5, .02)
    p.poly([(0, 62), (9, 62), (25, 68), (31, 75), (0, 75)], .15, True)  # coat
    p.neck(6.2, .8)
    p.poly([(-6.5, 63), (0, 73), (6.5, 63), (4, 75), (-4, 75)], .6)
    # the light on the curls: locks coiling outward and down, bright where a coil comes to the front
    for s in (1, -1):
        for lock in range(11):
            a = -1.5 + lock * .27
            x, y = 9 + 6 * math.cos(a), 25 + 13 * math.sin(a)
            t, r = rnd.uniform(0, 6), rnd.uniform(1.9, 2.6)
            last = None
            for k in range(130):
                x += .27 * math.cos(a)
                y += .25 * math.sin(a) + .035
                a += .0045
                t += .33
                q = (s * (x + r * math.cos(t)), y + r * math.sin(t))
                front = max(0, math.sin(t + .8))
                if last and front > .15 and x < 40 and 3 < y < 66 and not (x < 14 and y > 13):
                    p.line([last, q], (1 if s < 0 else .75) * front, 1.1)
                last = q
    p.form([(10, 6), (14, 11.5), (21, 14.2), (30, 14.6), (38, 13.6), (46, 10), (52, 6), (55, 2.6)], 1.0)
    p.features(30, 1.0, lips=.55, nose=.8)
    p.soft(0, 46.8, 4.4, 1.9, -.6, .5)  # full, dark lips
    # hair falling over the forehead and the temples
    for s in (1, -1):
        p.poly([(0, 8), (0, 12.5), (6 * s, 14.5), (11 * s, 20), (13.4 * s, 29), (13 * s, 40), (17 * s, 46), (18 * s, 20), (10 * s, 8)], .03)
        p.line([(3 * s, 11), (8 * s, 13.5), (12.5 * s, 19)], .4, .7)
        p.line([(14.5 * s, 25), (15.8 * s, 29), (14.4 * s, 33), (15.8 * s, 37), (14.6 * s, 41)], .45 if s < 0 else .3, .8)
        # narrow glasses
        p.poly([(1.4 * s, 27.6), (13 * s, 26), (12.6 * s, 31), (8.4 * s, 33.2), (3 * s, 32.8)], 0)
    p.line([(-2, 28.4), (2, 28.4)], .04, .8)
    p.line([(-10, 28.6), (-6.5, 28.6)], .8, .7)
    return p


def collar():
    p = Portrait()
    p.poly([(0, 62), (12, 61), (28, 66), (38, 71), (41, 75), (0, 75)], .10, True)  # long black coat
    p.neck(8, .76)
    for s in (1, -1):  # the high collar
        p.poly([(6.5 * s, 66), (8.6 * s, 51), (14 * s, 54), (15 * s, 66), (6 * s, 75), (1 * s, 75)], .16)
        p.line([(8.6 * s, 51.5), (6.8 * s, 65), (1.2 * s, 75)], .55 if s < 0 else .36, .8)
        p.oval(16.4 * s, 34, 2, 4.4, .5 if s < 0 else .34)
    p.form([(6, 7), (10, 12.5), (17, 15.8), (29, 16.2), (39, 15), (47, 11.6), (53, 7.4), (56.5, 3)], .96)
    p.features(30, .96)
    # short dark hair, standing up a little
    p.poly([(-17, 27), (-17.4, 15), (-15, 8), (-11, 6), (-9.5, 2.6), (-6, 4), (-3, 1), (.5, 3), (4, .8), (7, 3.4), (10.5, 2.4),
            (12.5, 6), (16, 8.6), (17.4, 15), (17, 27), (15, 20), (12.6, 14.5), (9, 15.6), (6, 12.8), (2, 15), (-2, 12.6),
            (-6, 14.8), (-10, 13), (-13, 16), (-15, 21)], .06)
    for x, lean in ((-12, -2), (-8.5, -1.4), (-5, -.6), (-1, .4), (3, 1), (7, 1.6), (11, 2.2)):
        p.line([(x, 12), (x + lean * .4, 8), (x + lean, 4)], .34 if x < 1 else .22, .7)
    # small oval glasses
    for s in (1, -1):
        p.oval(7.6 * s, 30, 6, 3.4, 0)
        p.line([(12.6 * s, 29.4), (16 * s, 30)], .04, .8)
    p.line([(-2.4, 29.2), (2.4, 29.2)], .05, .8)
    p.line([(-10, 28.8), (-7, 28.4)], .75, .7)
    return p


def bald():
    p = Portrait()
    p.poly([(0, 60), (13, 60), (33, 65), (45, 70), (49, 75), (0, 75)], .14, True)  # leather coat, wide collar
    p.neck(10, .56)
    for s in (1, -1):
        p.poly([(9 * s, 59), (19 * s, 62), (13 * s, 73), (4 * s, 75)], .2)
        p.line([(9 * s, 59.5), (4 * s, 75)], .5 if s < 0 else .32, .8)
        p.line([(19 * s, 62), (13 * s, 73)], .36 if s < 0 else .22, .7)
        p.line([(27 * s, 65), (40 * s, 70)], .34 if s < 0 else .2, .8)
        p.oval(17.4 * s, 33.5, 2.1, 4.6, .42 if s < 0 else .28)
    # bald: the skull ends where the others' hair does, but is shaded darker than their faces
    p.form([(8.5, 6), (11, 11.5), (16, 15.4), (23, 17), (32, 17.2), (41, 16.6), (48, 14.2), (53, 10.4), (56.5, 6)], .8)
    p.soft(-5.5, 14.5, 4.5, 2.4, .5, 1.8)  # the light on the skull
    p.soft(7, 12, 9, 4, -.3, 3)
    p.features(30, .8, lips=.4, nose=1.35)
    p.line([(-12.5, 23.4), (-4, 24)], .12, 1.3)  # brows
    p.line([(4, 24), (12.5, 23.4)], .1, 1.3)
    for s in (1, -1):  # round glasses without temples, a reflection in each
        p.oval(7.2 * s, 30.8, 5.8, 5, 0)
    p.line([(-2, 29.6), (2, 29.6)], .06, .8)
    p.line([(-10, 28.8), (-8, 27.6)], .8, .7)
    p.line([(4.4, 28.8), (6.2, 27.6)], .55, .7)
    return p


FIGURES = {"suit": suit, "curls": curls, "collar": collar, "bald": bald}


def main():
    made = {n: f() for n, f in FIGURES.items()}
    out = {}
    for n, p in made.items():
        outline, glow = p.contours()
        out[n] = {"code": p.sample(), "outline": outline, "glow": glow}
        print(n, sum(len(loop) // 2 for level in glow for loop in level), "points")
    dump = lambda v: json.dumps(v, separators=(",", ":"))
    with open(sys.argv[1], "w") as f:
        f.write("// matrix-falls: how the light falls on each figure, made by tools/gen_faces.py. Don't edit by hand.\n"
                f"// code: brightness per character, \".\" outside the figure, 0 dark .. {LEVELS} bright. outline, glow: closed\n"
                "// loops of x, y in tenths of a px; glow has the areas at least as bright as each level.\n")
        f.write(f"export const LEVELS = {LEVELS};\nexport const SIZE = {{ w: {W}, h: {H} }};\nexport const FACES = {{\n")
        for n, v in out.items():
            f.write(f"  {n}: {{\n    code: [\n" + "".join(f'      "{row}",\n' for row in v["code"]) + "    ],\n")
            f.write(f"    outline: {dump(v['outline'])},\n    glow: [\n" + "".join(f"      {dump(g)},\n" for g in v["glow"]) + "    ],\n  },\n")
        f.write("};\n")
    if len(sys.argv) > 2:
        sheet = Image.new("L", (W * S * 4, H * S))
        for i, p in enumerate(made.values()):
            sheet.paste(p.light, (i * W * S, 0))
        sheet.resize((W * 16, H * 4)).save(sys.argv[2])


main()
