// matrix-falls: figures made of the falling code itself, no pictures.
//
// A figure is a map of how brightly the code shines at each cell (faces.js). The characters keep falling
// through it, one row a frame; the light stays where the figure is. Behind them lies its glow, contours of
// that light, like on an old screen. Dark glasses and black hair are places without light.

import { div, PathBuilder } from "gpui-kit";
import { FONT, CHARS, rng } from "./falls.js";
import { FACES, SIZE } from "./faces.js";

const STEPS = 22; // frames until the characters and the glimmer come round
const INK = 0.65; // the characters', so that they don't cover the features
const SHADES = ["dim", "half", "bright", "head"];
const SHADE = [null, 0, 0, 1, 1, 2, 2]; // brightness -> shade
const GLOW = "24"; // the opacity (hex) every level adds, six of them on the brightest spots

// Frames for one figure, one list per shade.
export function portrait(who, seed) {
  const map = FACES[who].code;
  const r = rng(seed);
  for (let i = 0; i < 5; i++) r();
  const cols = map[0].length;
  const chars = Array.from({ length: cols }, () => Array.from({ length: STEPS }, () => CHARS[Math.floor(r() * CHARS.length)]));
  const drop = Array.from({ length: cols }, () => Math.floor(r() * STEPS)); // a drop runs down each column
  const out = Object.fromEntries(SHADES.map((s) => [s, []]));
  for (let k = 0; k < STEPS; k++) {
    const grid = SHADES.map(() => map.map(() => new Array(cols).fill(" ")));
    map.forEach((row, y) => {
      for (let x = 0; x < cols; x++) {
        const light = Number(row[x]);
        if (!light) continue; // outside, or dark
        const age = (drop[x] + k - y + STEPS) % STEPS;
        const shade = age === 0 && light > 2 ? 3 : Math.min(2, SHADE[light] + (age < 3 ? 1 : 0));
        grid[shade][y][x] = chars[x][(y - k + STEPS) % STEPS];
      }
    });
    SHADES.forEach((s, i) => out[s].push(grid[i].map((l) => l.join("").trimEnd()).join("\n")));
  }
  return out;
}

export const sizeOf = (scale) => ({ w: SIZE.w * scale, h: SIZE.h * scale });

// Paths are in shares of their element, so one serves every size; built once per figure.
const paths = new Map();
function pathsOf(who) {
  let p = paths.get(who);
  if (p) return p;
  const build = (loops) => {
    if (!loops.length) return null;
    const x = (v) => `${v / SIZE.w * 10}%`, y = (v) => `${v / SIZE.h * 10}%`;
    let b = PathBuilder.fill();
    for (const l of loops) {
      b = b.move_to(x(l[0]), y(l[1]));
      for (let i = 2; i < l.length; i += 2) b = b.line_to(x(l[i]), y(l[i + 1]));
      b = b.close();
    }
    return b.build();
  };
  p = { outline: build(FACES[who].outline), glow: FACES[who].glow.map(build).filter(Boolean) };
  paths.set(who, p);
  return p;
}

// Makes a figure's paths ahead of its first render.
export const warm = (who) => { pathsOf(who); };

// Its elements: the water behind it goes dark in its outline, then its glow and the code. ms 0: standing still.
// grow { id, shown, sink }: the light comes up behind the water once `shown` turns 1, and
// runs down, the brightest first, with `sink`.
export function shining(who, frames, scale, ms, colors, grow = null) {
  const { w, h } = sizeOf(scale);
  const { outline, glow } = pathsOf(who);
  const rise = (el, n, delay, duration, full = 1) => {
    if (!grow) return el.opacity(full);
    // on the way out every part runs down by itself, so the face smears like wet paint
    const how = grow.sink ? { delay: n === "code" ? 0 : n === "dark" ? 700 : (5 - n) * 130, duration: 1700, easing: "ease-in" }
      : { delay, duration, easing: "ease-in-out" };
    return el.id(`light-${grow.id}-${n}`).opacity(grow.shown * full).top(grow.sink ? h * 0.85 : 0)
      .transition("opacity", how).transition("top", how);
  };
  const paint = (path, color, n, delay, duration) => rise(div().absolute().left(0).top(0).w(w).h(h), n, delay, duration)
    .child(window.paint_path(path, color).absolute().left(0).top(0).w(w).h(h));
  const fs = h / FACES[who].code.length;
  const code = div().absolute().left(0).top(0).w(w + fs).h(h).children(SHADES.map((s) => {
    const el = div().absolute().left(0).top(0).w(w + fs).h(h)
      .font_family(FONT).text_size(fs).line_height(`${fs}px`).whitespace_nowrap().text_color(colors[s]);
    return ms ? el.frames(frames[s], ms) : el.child(frames[s][0]);
  }));
  return [paint(outline, colors.dark, "dark", 300, 900),
    ...glow.map((g, i) => paint(g, `${colors.bright}${GLOW}`, i, 500 + i * 170, 1100)),
    rise(code, "code", 900, 1300, INK)];
}
