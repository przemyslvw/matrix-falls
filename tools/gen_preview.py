"""Build the gallery poster (preview.png) and the thumbnail Herdr shows in its settings.

Only from real assets: the window background (mods/matrix-falls/art/bg.png) and a real demo-mode
screenshot of the window (screenshot.png, 1920 px wide, the falls at y 1003-1122).

Usage: python3 -I tools/gen_preview.py screenshot.png preview.png layouts/Matrix-Falls.png
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

shot_path, out, thumb = sys.argv[1:4]
repo = Path(__file__).resolve().parent.parent
W, H = 2560, 1600
NIGHT, DARK, GREEN, PALE, DIM = (3, 10, 6), (1, 5, 3), (53, 240, 122), (214, 255, 226), (63, 191, 109)


def font_file(pattern):
    """Path of an installed font (fontconfig)."""
    return subprocess.run(["fc-match", "-f", "%{file}", pattern], capture_output=True, text=True, check=True).stdout


BOLD, SEMI = font_file("Noto Sans Mono:style=ExtraBold"), font_file("Noto Sans Mono:style=SemiBold")


def pixel_text(text, size, scale, color, font):
    """Type without antialiasing, scaled up, so that it reads as pixels like the glyphs."""
    f = ImageFont.truetype(font, size)
    l, t, r, b = f.getbbox(text)
    im = Image.new("RGBA", (r - l + 1, b - t + 1), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.fontmode = "1"
    d.text((-l, -t), text, font=f, fill=color)
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


canvas = Image.new("RGB", (W, H), NIGHT)
canvas.paste(Image.open(repo / "mods/matrix-falls/art/bg.png").convert("RGB"), (0, 0))

# The words stand on dark, softly, so that the rain doesn't cross them.
scrim = Image.new("L", (W, H))
ImageDraw.Draw(scrim).rectangle((0, 90, 1180, 1090), fill=225)
canvas.paste(Image.new("RGB", (W, H), NIGHT), (0, 0), scrim.filter(ImageFilter.GaussianBlur(70)))
d = ImageDraw.Draw(canvas)

# The falls, three times their size.
shot = Image.open(shot_path).convert("RGB")
top, high, left = 1003, 119, 412
strip = shot.crop((left, top, left + 854, top + high)).resize((854 * 3, high * 3), Image.LANCZOS).crop((0, 0, W, high * 3))
sy = H - strip.height
d.rectangle((0, sy - 12, W, sy - 1), fill=DARK)
d.rectangle((0, sy - 5, W, sy - 1), fill=GREEN)
canvas.paste(strip, (0, sy))

# The whole window.
iw = 1190
inset = shot.resize((iw, round(shot.height * iw / shot.width)), Image.LANCZOS)
ix, iy = W - iw - 100, 230
glow = Image.new("L", (W, H))
ImageDraw.Draw(glow).rectangle((ix - 14, iy - 14, ix + iw + 13, iy + inset.height + 13), fill=120)
glow = glow.filter(ImageFilter.GaussianBlur(38))
glow.paste(0, (0, sy - 12, W, H))
canvas.paste(Image.new("RGB", (W, H), GREEN), (0, 0), glow)
d.rectangle((ix - 5, iy - 5, ix + iw + 4, iy + inset.height + 4), fill=GREEN)
canvas.paste(inset, (ix, iy))


def write(text, x, y, size, scale, color, font):
    im = pixel_text(text, size, scale, color, font)
    canvas.paste(im, (x, y), im)


write("MATRIX FALLS  /  a Herdr layout", 110, 150, 15, 3, GREEN, SEMI)
for i, line in enumerate(("YOUR AGENTS,", "MADE OF CODE.")):
    write(line, 110, 420 + i * 138, 19, 7, PALE, BOLD)
for i, (line, color) in enumerate((("They step out of the falls to work,", PALE), ("stand still when they need you,", GREEN),
                                   ("and run down with the water when done.", DIM))):
    write(line, 110, 790 + i * 68, 15, 3, color, SEMI)
canvas.save(out, optimize=True)

shot.crop((0, 0, shot.width, 1152)).resize((480, 288), Image.LANCZOS).save(thumb, optimize=True)
