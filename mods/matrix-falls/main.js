// matrix-falls: a waterfall of code under the terminals, with the active agents standing in it.
// Every agent that is up to something is a figure in a suit and dark glasses, made of the falling
// code itself (portrait.js), no pictures: the code pours into its shape and keeps falling through it.
// Each keeps its place while it is there; a newcomer takes the widest gap.
// working: the code runs through it, faster or slower by what the agent does;
// There are four figures: a suit, black curls, a high collar and a bald one. Each session draws one
// at random and keeps it until it ends (cast.js).
// blocked: its code stands still, a "!" blinks and the label lights up; done: slow code and a check;
// idle: not in the falls at all. Click a figure to show its agent.
// Kimi or agy started by another agent with `hc run` reports no status, so it isn't in agents(): it stands
// in the falls beside its parent while its terminal lives, and a click peeks at its terminal.
// Claude Code agents with the pixel-flotilla hook (integrations/claude-code in the repo) also tell what
// they do (thinking, reading...), and their subagents pour in as copies behind the
// figure, up to four, the rest as a number.
// Labels are English, or Polish when the system language is Polish (FLOTILLA_LANG=en|pl forces one).
// Layout props: {"demo": true} a made-up crew in every state ("flow": two of them come and go), {"calm": true} nothing moves,
// {"lang": "en"|"pl"}, {"colors": true} figures and streams in their agent's color (Claude orange,
// Codex teal, Kimi light blue, agy blue, others lime).

import { View, div, PathBuilder, Background } from "gpui-kit";
import { agents, terminals, run, theme, checking, readTextFile, home, exec, props, settings } from "herdr";
import { sheet, falling, columnOf, rng, CELL_W, CELL_H, CHARS, FONT } from "./falls.js";
import { assign, seat, seatBeside } from "./cast.js";
import { portrait, warm, shining, sizeOf } from "./portrait.js";

const H = 108; // the strip's height, as in the layout
const ROWS = Math.ceil(H / CELL_H);
const STEPS = 18; // frames until a drop comes round; more than ROWS, so columns also run dry
const CAST_KEY = "cast"; // in localStorage
const POLL = 1000; // activity files, only while a Claude agent works
const FRESH = 15 * 60 * 1000; // older activity is ignored
const SLOT = 126; // an agent's box: the figure, its label, the click
const COPY = 0.66; // the size of a subagent's copy
const COPIES = 4; // at most behind one agent; the rest is a number
const COPY_AT = [-58, 58, -92, 92]; // their middles, px from the agent's
const BESIDE = 176; // from an agent to one it started, px
const LINE = 15;
const MOVE = { duration: 900, easing: "ease-in-out" };
// A new figure comes from behind the falls. The same water runs on in front of its place, so nothing shows;
// its light goes on behind; then column after column runs dry from the top, at the falls' own pace.
const POUR = { wait: 450, spread: 1300, row: [100, 160] }; // first and latest start, ms a row
// Leaving: a few drops like the falls' run over it and take the light along, the brightest parts first.
const SINK = { drops: 8, spread: 800, row: [75, 115], tail: 9, time: 3000 };
const COMING = POUR.wait + POUR.spread + 14 * POUR.row[1] + 100; // every column is dry and its drop gone
const BETWEEN = 450; // between two newcomers
const FADE = { duration: 1100, delay: 1200, easing: "ease-in-out" };
const FADE_LABEL = { duration: 900, delay: 2500, easing: "ease-out" };

const NIGHT = "#030a06";
const LABEL_COLOR = "#a9e8bd";
const DOING_COLOR = "#3fbf6d";
// The falls: three sheets at their own pace, the slower the dimmer, so the near water runs faster.
// Each repeats after its own number of columns, so together they never look tiled.
const WATER = [
  { cols: 41, ms: 170, share: 0.75, seed: 11, colors: { head: "#1f7a3f", body: "#125029", tail: "#0b321a" } },
  { cols: 37, ms: 110, share: 0.5, seed: 23, colors: { head: "#7dffa6", body: "#1fa84e", tail: "#11602d" } },
  { cols: 53, ms: 70, share: 0.28, seed: 37, colors: { head: "#eafff0", body: "#35f07a", tail: "#1a8f45" } },
];
const FOAM = { cols: 47, ms: 90, share: 0.8, seed: 51, colors: { head: "#eafff0", body: "#8dffb3", tail: "#2fc266" } };

const TINT = { "claude-code": "claude", codex: "codex", "kimi-code": "kimi", antigravity: "agy" };
const STREAM = { // head, body, tail
  claude: { head: "#fff0e4", body: "#ff8a4c", tail: "#8a4522" },
  codex: { head: "#eafffa", body: "#3fe0c0", tail: "#1c7363" },
  kimi: { head: "#ffffff", body: "#5cb8ff", tail: "#2a5f8a" },
  agy: { head: "#e6edff", body: "#4d86ff", tail: "#28478a" },
  other: { head: "#f3ffe9", body: "#8fe84a", tail: "#477824" },
  blocked: { head: "#ffe0e0", body: "#ff4d5e", tail: "#8a2430" },
  done: { head: "#eafff0", body: "#35f07a", tail: "#1a7a3c" },
  mono: { head: "#eafff0", body: "#35f07a", mid: "#1f9c4c", tail: "#125c2c" },
};
const tintOf = (app) => TINT[app] ?? "other";
const LABEL = { "claude-code": "Claude", "kimi-code": "Kimi", antigravity: "agy" };
const ACT_LABEL = {
  en: { think: "thinking", scan: "reading", build: "editing", run: "running", test: "testing", web: "browsing", compact: "compacting" },
  pl: { think: "myśli", scan: "czyta", build: "edytuje", run: "uruchamia", test: "testuje", web: "przegląda", compact: "kompaktuje" },
};
const STATUS_LABEL = {
  en: { blocked: "needs you", done: "done", working: "working" },
  pl: { blocked: "czeka na Ciebie", done: "gotowe", working: "pracuje" },
};
// How fast a working agent's stream falls, ms per row.
const PACE = { think: 150, scan: 80, build: 70, run: 55, test: 55, web: 110, compact: 210 };
const PACE_ANY = 85;
const PACE_DONE = 260;

// The demo crew (props {"demo": true}): neutral names, every state; the idle one stays out of the falls.
const DEMO = [
  { address: "demo-1", who: "suit", app: "claude-code", status: "working", space_name: "api", act: "build", subs: 2 },
  { address: "demo-2", who: "curls", app: "kimi-code", status: "working", space_name: "web", act: "test" },
  { address: "demo-3", who: "collar", app: "antigravity", status: "blocked", space_name: "docs" },
  { address: "demo-4", who: "bald", app: "claude-code", status: "done", space_name: "infra" },
  { address: "demo-5", who: "suit", app: "codex", status: "working", space_name: "search", act: "think" },
  { address: "demo-7", who: "collar", app: "antigravity", status: "working", space_name: "api", act: "scan", kid: true, parent: "demo-1" },
  { address: "demo-6", app: "codex", status: "idle", space_name: "shell" },
].map((a) => ({ tab_name: "1", title: "", ...a }));

// A dark spot without an edge: ovals within ovals, each adding a little. cx, cy, rx, ry in px.
const OVALS = 9;
let oval = null;
function shadow(cx, cy, rx, ry, alpha) {
  if (!oval) {
    const at = (a) => [`${50 + 50 * Math.cos(a)}%`, `${50 + 50 * Math.sin(a)}%`];
    let b = PathBuilder.fill().move_to(...at(0));
    for (let i = 1; i < 32; i++) b = b.line_to(...at((i * Math.PI) / 16));
    oval = b.close().build();
  }
  return Array.from({ length: OVALS }, (_, i) => {
    const k = 1 - i / (OVALS + 1);
    return window.paint_path(oval, `${NIGHT}${alpha}`).absolute().left(cx - rx * k).top(cy - ry * k).w(2 * rx * k).h(2 * ry * k);
  });
}

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// Child terminals running an agent CLI that reports no status: named <cmd>-* or with <cmd> in argv.
const KID_APPS = [
  { cmd: "kimi", app: "kimi-code" },
  { cmd: "agy", app: "antigravity" },
].map((k) => ({ ...k, name: new RegExp(`^${k.cmd}-`), argv: new RegExp(`(^|[\\s/;&|(])${k.cmd}(\\s|$)`) }));
const kidApp = (t) => KID_APPS.find((k) => k.name.test(t.name ?? "") || (t.argv ?? []).some((s) => k.argv.test(String(s))));

function childKids(list) {
  const known = new Set(list.map((a) => a.address));
  const kids = [];
  for (const t of terminals()) {
    if (t.state !== "live" || !t.parent || known.has(t.address)) continue;
    const k = kidApp(t);
    if (!k) continue;
    const parent = list.find((a) => a.address === t.parent);
    kids.push({ address: t.address, app: k.app, status: "working", kid: true, parent: t.parent, focused: false,
      space_name: parent?.space_name ?? k.cmd, tab_name: parent?.tab_name ?? "", title: t.name || k.cmd });
  }
  return kids;
}

// A rectangle fading from `from` (top) to `to` (bottom).
function fade(from, to) {
  const rect = PathBuilder.fill().move_to("0%", "0%").line_to("100%", "0%").line_to("100%", "100%")
    .line_to("0%", "100%").close().build();
  return window.paint_path(rect, Background.linear_gradient(180, from, to)).absolute().left(0).top(0).size_full();
}

export default class MatrixFalls extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.demo = !!p.demo;
    if (p.demo === "flow" && !checking()) { // two of the crew keep leaving and coming back
      cx.timer.every(7000, (cx) => { this.away = !this.away; cx.notify(); });
    }
    this.calm = !!p.calm;
    this.mono = !p.colors;
    this.lang = p.lang === "pl" ? "pl" : "en";
    if (!checking() && !p.lang) {
      cx.spawn(async (cx) => {
        try {
          const r = await exec("sh", ["-c", 'printf %s "${FLOTILLA_LANG:-${LC_ALL:-${LC_MESSAGES:-$LANG}}}"']);
          this.lang = /^pl/i.test(r.stdout.trim()) ? "pl" : "en";
          cx.notify();
        } catch {}
      });
    }
    this.width = 1200;
    this.acts = new Map(); // address -> activity from the hook
    this.phase = new Map(); // address -> "above" (just came), "pouring", "here"
    this.keys = new Map(); // address -> the ids of its stay
    this.places = new Map(); // address -> its place, a share of the width, kept for its stay
    this.last = new Map(); // address -> how it was drawn last: { a, f, who, key, act }
    this.leaving = new Map(); // key -> the same, for those running down with the water, with their phase: "turning", "sinking"
    this.copies = new Map(); // key -> COPIES places for subagents: null or { id, phase }
    this.veils = new Map(); // key -> the water in front of a newcomer
    this.turns = 0; // counts arrivals: every stay gets its own element ids
    this.coming = null; // the timer of the next newcomer
    this.who = new Map(); // address -> its figure
    this.sessions = new Map(); // address -> Claude session id, from the hook's file
    this.tried = new Set(); // Claude agents whose hook file was read since they came
    this.saved = {}; // the draws, see cast.js
    try { this.saved = JSON.parse(localStorage.getItem(CAST_KEY)) ?? {}; } catch {}
    this.poller = null;
    this.reading = false;
    this.water = null; // the falls' frames, made once
    this.streams = new Map(); // "figure:address" -> its frames
  }

  // Agents with something going on: Herdr's plus their Kimi and agy children, without the idle ones.
  list() {
    const all = this.demo ? DEMO.filter((a, i) => !(this.away && (i === 1 || i === 3))) : agents();
    return [...all, ...(this.demo ? [] : childKids(all))].filter((a) => ["working", "blocked", "done"].includes(a.status));
  }

  act(a) {
    if (a.status !== "working") return null;
    if (this.demo) return { act: a.act, subs: this.away && a.subs ? 6 : a.subs ?? 0 };
    const s = this.acts.get(a.address);
    return s && s.act !== "done" ? s : null;
  }

  watch(cx, list) {
    if (checking() || this.demo) return;
    const claude = list.some((a) => a.status === "working" && a.app === "claude-code");
    if (claude && !this.poller) {
      this.poller = cx.timer.every(POLL, (cx) => this.poll(cx));
      this.poll(cx);
    } else if (!claude && this.poller) { this.poller.cancel(); this.poller = null; this.acts.clear(); }
  }

  poll(cx) {
    if (this.reading) return;
    this.reading = true;
    cx.spawn(async (cx) => {
      let changed = false;
      try {
        const dir = `${home()}/.local/state/pixel-flotilla`;
        for (const a of this.list()) {
          if (a.app !== "claude-code") continue;
          let s = null;
          try { s = JSON.parse(await readTextFile(`${dir}/${a.address}.json`)); } catch {}
          if (!this.tried.has(a.address)) { this.tried.add(a.address); changed = true; }
          if (s?.session && this.sessions.get(a.address) !== s.session) { // kept even when the activity is stale
            this.sessions.set(a.address, s.session);
            changed = true;
          }
          // only what is drawn: the file changes with every tool call
          s = s && Date.now() - (s.t ?? 0) <= FRESH ? { act: s.act, subs: s.subs ?? 0 } : null;
          const old = this.acts.get(a.address) ?? null;
          if (JSON.stringify(old) === JSON.stringify(s)) continue;
          changed = true;
          if (s) this.acts.set(a.address, s); else this.acts.delete(a.address);
        }
      } finally { this.reading = false; }
      if (changed) cx.notify();
    });
  }

  waterfall() {
    this.water ??= {
      sheets: WATER.map((l) => sheet(l.cols, ROWS, { seed: l.seed, steps: STEPS, share: l.share })),
      foam: sheet(FOAM.cols, 1, { seed: FOAM.seed, steps: 7, share: FOAM.share, min: 2, max: 4 }),
    };
    const across = (frames, l, rows) => Array.from({ length: Math.ceil(this.width / (l.cols * CELL_W)) }, (_, i) =>
      falling(frames, l.cols, rows, this.calm ? 0 : l.ms, l.colors, i * l.cols * CELL_W)).flat();
    const foam = div().absolute().left(0).top(H - CELL_H).w(this.width).h(CELL_H).overflow_hidden().opacity(0.7)
      .children(across(this.water.foam, FOAM, 1));
    const mist = div().absolute().left(0).top(H - 40).w(this.width).h(40).child(fade("#35f07a00", "#35f07a38"));
    if (!this.calm) mist.loop("opacity", { from: 0.55, to: 1, period: 3600 });
    const water = WATER.map((l, i) => across(this.water.sheets[i], l, ROWS));
    const front = water.pop();
    return { front, back: [
      ...water.flat(),
      div().absolute().left(0).top(0).w(this.width).h(26).child(fade("#030a06d0", "#030a0600")), // out of the dark, over the lip
      mist, foam,
    ] };
  }

  // A figure's frames, made once per agent.
  portrait(who, address) {
    const key = `${who}:${address}`;
    let p = this.streams.get(key);
    if (!p) this.streams.set(key, (p = portrait(who, hash(address))));
    return p;
  }

  // ghost: one that is leaving, drawn where and how it stood.
  agent(a, ghost = null) {
    const t = theme();
    const act = ghost ? ghost.act : this.act(a);
    const more = Math.max(0, (act?.subs ?? 0) - COPIES);
    const w = SLOT;
    const f = ghost?.f ?? this.places.get(a.address) ?? 0.5;
    const x = Math.round(Math.max(0, Math.min(this.width - w, f * this.width - w / 2)));
    const who = ghost?.who ?? this.who.get(a.address) ?? "suit";
    const fig = sizeOf(1);
    const blocked = a.status === "blocked", done = a.status === "done", working = a.status === "working";
    const tint = this.mono ? "mono" : tintOf(a.app);
    const colors = STREAM[this.mono ? "mono" : blocked ? "blocked" : done ? "done" : tint];
    const pace = this.calm || blocked ? 0 : done ? PACE_DONE : PACE[act?.act] ?? PACE_ANY;

    // The falls behind go dim around the figure, with no edge to see.
    const halo = shadow(w / 2, H / 2 - 12, 74, 62, "24");

    const fx = Math.round((w - fig.w) / 2), fy = H - 2 * LINE - 3 - fig.h;
    const phase = ghost?.phase ?? this.phase.get(a.address);
    const here = phase === "here", sinking = phase === "sinking", shown = phase === "above" || sinking ? 0 : 1;
    const key = ghost?.key ?? this.keys.get(a.address) ?? a.address;
    if (!ghost) this.last.set(a.address, { a, f, who, key, act });
    const code = this.portrait(who, a.address);
    const light = { dark: `${NIGHT}e0`, dim: colors.tail, half: colors.mid ?? colors.tail, bright: colors.body, head: colors.head };
    // Subagents: copies of the agent behind it (tend), each with its own drops.
    const small = sizeOf(COPY);
    const copies = (this.copies.get(key) ?? []).map((c, k) => {
      if (!c) return null;
      const out = c.phase === "sinking";
      return div().absolute().left(Math.round(w / 2 - small.w / 2 + COPY_AT[k])).top(fy + fig.h - small.h).w(small.w).h(small.h)
        .child(div().absolute().left(0).top(0).w(small.w).h(small.h).opacity(k < 2 ? 0.5 : 0.35)
          .children(shining(who, code, COPY, pace, light, { id: c.id, shown: c.phase === "above" || out ? 0 : 1, sink: out })))
        .children(c.phase === "here" ? [] : this.over(c.id, x + Math.round(w / 2 - small.w / 2 + COPY_AT[k]), 0, small.w, -(fy + fig.h - small.h), colors, c.phase, 4));
    }).filter(Boolean).reverse();
    const body = div().absolute().left(fx).top(fy).w(fig.w).h(fig.h)
      .children(shining(who, code, 1, pace, light, { id: key, shown, sink: sinking }))
      .children(here ? [] : this.over(key, x + fx, 0, fig.w, -fy, colors, phase));

    const badge = (color, text) => div().absolute().left(fx + fig.w - 4).top(fy - 4).text_size(18).font_bold().text_color(color).child(text);
    const mark = blocked ? badge(colors.head, "!") : done ? badge(colors.body, "✓") : null;
    if (blocked && !this.calm) mark.loop("opacity", { from: -1, to: 2, period: 800, easing: "linear" });

    const count = more ? [div().absolute().left(Math.round(w / 2 + COPY_AT[3] + 14)).top(H - 2 * LINE - 20).text_size(12).font_bold().whitespace_nowrap()
      .w(30).text_color(LABEL_COLOR).child(`+${more}`)] : [];

    // The color tells the agent, so the label is just the space; untinted agents keep their name.
    const name = TINT[a.app] && !this.mono ? a.space_name : `${LABEL[a.app] ?? a.app ?? "?"} · ${a.space_name}`;
    const doing = ACT_LABEL[this.lang][act?.act] ?? STATUS_LABEL[this.lang][a.status];
    const line = (text, color) => div().w(w).h(LINE).flex().justify_center().line_height(`${LINE}px`)
      .child(div().max_w(room).truncate().text_color(color).child(text));
    // and once more behind the text, so the water doesn't cross it
    const nearest = Math.min(1, ...[...this.places].filter(([k]) => k !== a.address).map(([, g]) => Math.abs(g - f)));
    const room = Math.max(60, Math.min(w, nearest * this.width - 6));
    const pool = shadow(w / 2, LINE + 1, 62, 22, "50");
    const label = div().absolute().left(0).top(H - 2 * LINE - 2).w(w).h(2 * LINE + 2).flex().flex_col().text_size(11)
      .children(pool)
      .child(line(name, a.focused ? t.accent : LABEL_COLOR))
      .child(line(doing, blocked ? colors.head : this.mono ? DOING_COLOR : colors.body));

    // Two boxes moving as one: the figure, and above every figure the labels and the clicks.
    const box = (id) => div().id(`${id}-${key}`).absolute().left(x).top(0).w(w).h(H).transition("left", MOVE);
    const fading = (id, how) => div().id(`${id}-${key}`).absolute().left(0).top(0).w(w).h(H).opacity(shown).transition("opacity", sinking ? { duration: id === "around" ? 1500 : 600, delay: id === "around" ? 700 : 0, easing: "ease-in-out" } : how);
    const under = box("figure").child(fading("around", FADE).children(halo)).children(copies).child(body);
    const over = box("agent");
    if (!ghost) {
      over.cursor_pointer()
        .tooltip(`${a.space_name} / ${a.tab_name}: ${a.title || a.app || ""} (${a.status}${act?.act ? `, ${act.act}` : ""})`)
        .on_click(() => { if (!this.demo) run(a.kid ? "terminal.peek" : "agent.focus", { terminal: a.address }); });
    }
    over
      .child(fading("words", FADE_LABEL).children(mark ? [mark] : []).children(count).child(label));
    return { under, over };
  }

  // Gives everyone a figure. Returns who can be shown: a Claude agent waits a moment for its hook file,
  // or it could come as one figure and turn into its session's another.
  cast(cx, all) {
    if (this.demo) {
      for (const a of all) this.who.set(a.address, a.who);
      return all;
    }
    const here = new Set(all.map((a) => a.address));
    for (const k of [...this.tried]) if (!here.has(k)) this.tried.delete(k);
    for (const k of [...this.sessions.keys()]) if (!here.has(k)) this.sessions.delete(k);
    const waits = (a) => !checking() && a.app === "claude-code" && !this.tried.has(a.address);
    if (all.some(waits)) this.poll(cx);
    const list = all.filter((a) => !waits(a));
    const r = assign(this.saved, list.map((a) => ({ address: a.address, session: this.sessions.get(a.address) })));
    this.who = r.who;
    this.saved = r.saved;
    if (r.dirty && !checking()) localStorage.setItem(CAST_KEY, JSON.stringify(r.saved));
    return list;
  }

  // New agents come in one at a time: Herdr drops a render that computes for too long, so a figure is made
  // ready between renders. Then it is drawn once without light, its drops are let go, and it is there.
  land(cx, list) {
    const ids = new Set(list.map((a) => a.address));
    for (const [k, phase] of [...this.phase]) {
      if (ids.has(k)) continue;
      this.phase.delete(k);
      if (phase !== "above" && this.last.has(k) && !checking() && !this.calm) this.leave(cx, this.last.get(k));
      this.last.delete(k);
      this.keys.delete(k);
      this.places.delete(k);
    }
    const next = list.find((a) => !this.phase.has(a.address))?.address;
    if (!next) return;
    if (checking() || this.calm) {
      for (const k of ids) { this.phase.set(k, "here"); if (!this.places.has(k)) this.places.set(k, seat(this.places.values())); }
      return;
    }
    if (this.coming) return;
    this.coming = cx.timer.after(this.phase.size ? BETWEEN : 50, (cx) => {
      this.coming = null;
      const who = this.who.get(next) ?? "suit";
      this.portrait(who, next);
      warm(who);
      const step = (ms, from, to) => cx.timer.after(ms, (cx) => {
        if (this.keys.get(next) === key && this.phase.get(next) === from) { this.phase.set(next, to); cx.notify(); }
      });
      this.phase.set(next, "above");
      const key = `${next}-${++this.turns}`;
      this.keys.set(next, key);
      const taken = [...this.places.values(), ...[...this.leaving.values()].map((g) => g.f)];
      const parent = this.places.get(list.find((a) => a.address === next)?.parent);
      this.places.set(next, parent === undefined ? seat(taken) : seatBeside(parent, taken, BESIDE / this.width));
      step(80, "above", "pouring");
      step(80 + COMING, "pouring", "here");
      cx.notify();
    });
  }

  // Keeps `want` subagents behind an agent: one more pours in at a time, one that is done runs down.
  tend(cx, key, want) {
    let slots = this.copies.get(key);
    if (!slots) {
      if (!want) return;
      this.copies.set(key, (slots = new Array(COPIES).fill(null)));
    }
    if (checking() || this.calm) {
      slots.forEach((_, i) => { slots[i] = i < want ? { id: `copy-${key}-${i}`, phase: "here" } : null; });
      return;
    }
    const step = (i, c, ms, phase) => cx.timer.after(ms, (cx) => {
      if (slots[i] !== c || (c.out && phase !== "sinking" && phase !== null)) return; // it is already leaving
      if (phase) c.phase = phase; else slots[i] = null;
      cx.notify();
    });
    slots.forEach((c, i) => {
      if (!c || i < want || c.out) return;
      c.out = true;
      c.phase = "turning";
      step(i, c, 80, "sinking");
      step(i, c, 80 + SINK.time, null);
    });
    const free = slots.findIndex((c, i) => !c && i < want);
    if (free < 0 || slots.busy) return;
    slots.busy = true;
    const c = { id: `copy-${key}-${++this.turns}`, phase: "above", out: false };
    slots[free] = c;
    step(free, c, 80, "pouring");
    step(free, c, 80 + COMING, "here");
    cx.timer.after(BETWEEN, (cx) => { slots.busy = false; cx.notify(); });
  }

  // Gone from the list: it stays in the falls until the water has taken it down.
  leave(cx, was) {
    this.leaving.set(was.key, { ...was, phase: "turning" });
    this.tend(cx, was.key, 0);
    cx.timer.after(80, (cx) => { const g = this.leaving.get(was.key); if (g) { g.phase = "sinking"; cx.notify(); } });
    cx.timer.after(80 + SINK.time, (cx) => { this.leaving.delete(was.key); this.copies.delete(was.key); cx.notify(); });
  }

  // The water over a figure while it comes or goes. x: the strip's px at the parent's left; from, width: the
  // figure's box in the parent; top: the strip's edge from there.
  over(key, x, from, width, top, colors, phase, drops = SINK.drops) {
    return phase === "turning" || phase === "sinking" ? this.drops(key, x, from, width, top, colors, phase, drops)
      : this.veil(key, x, from, width, top, phase);
  }

  // Coming: the falls once more in front of the figure, in step with those behind, cut into columns that
  // shrink toward their foot.
  veil(key, x, from, width, top, phase) {
    const first = Math.floor((x + from) / CELL_W), n = Math.ceil((x + from + width) / CELL_W) - first;
    const h = sizeOf(1).h;
    let v = this.veils.get(key);
    if (v?.first !== first) {
      v = { first, cols: Array.from({ length: n }, (_, i) => WATER.map((l, k) => columnOf(this.water.sheets[k], (first + i) % l.cols))) };
      this.veils.set(key, v);
    }
    const r = rng(hash(key) ^ 0x5bd1e995);
    return v.cols.map((sheets, i) => {
      const run = { delay: Math.round(POUR.wait + r() * POUR.spread), easing: "linear",
        duration: Math.round((h / CELL_H) * (POUR.row[0] + r() * (POUR.row[1] - POUR.row[0]))) };
      const still = div().absolute().left(0).bottom(0).w(CELL_W + 0.4).h(h).bg(NIGHT) // stays put while its box shrinks
        .children(sheets.flatMap((frames, k) => Object.keys(frames).map((s) => div().absolute().left(0).top(0).w(2 * CELL_W).h(ROWS * CELL_H)
          .font_family(FONT).text_size(CELL_H).line_height(`${CELL_H}px`).whitespace_nowrap().text_color(WATER[k].colors[s])
          .frames(frames[s], WATER[k].ms))))
        .child(div().absolute().left(0).top(0).w(CELL_W + 0.4).h(26).child(fade("#030a06d0", "#030a0600")));
      return div().absolute().left((first + i) * CELL_W - x).top(top).w(CELL_W + 0.4).h(h)
        .child(div().id(`veil-${key}-${i}`).absolute().left(0).bottom(0).w(CELL_W + 0.4).h(phase === "pouring" ? 0 : h)
          .overflow_hidden().transition("height", run).child(still))
        .child(this.edge(`edge-${key}-${i}`, phase === "pouring", run, h, r));
    });
  }

  // The last drop of a column: it runs along the edge, at the same speed, and on into the foam.
  edge(id, down, run, h, r) {
    const { colors } = WATER[1], tail = 5, far = H + tail * CELL_H;
    const part = (a, b, color) => div().absolute().left(0).top(a * CELL_H).w(2 * CELL_W).h((b - a) * CELL_H)
      .font_family(FONT).text_size(CELL_H).line_height(`${CELL_H}px`).whitespace_nowrap().text_color(color)
      .child(Array.from({ length: b - a }, () => CHARS[Math.floor(r() * CHARS.length)]).join("\n"));
    const start = -(tail - 1) * CELL_H; // its head on the edge
    return div().id(id).absolute().left(0).top(down ? start + far : start - CELL_H).w(2 * CELL_W).h(tail * CELL_H)
      .transition("top", { ...run, duration: Math.round((run.duration * far) / h) })
      .children([part(0, 2, colors.tail), part(2, tail - 1, colors.body), part(tail - 1, tail, colors.head)]);
  }

  // Going: a few drops on the falls' own columns, denser in the middle, where the face is.
  drops(key, x, from, width, top, colors, phase, drops) {
    const down = phase === "sinking";
    const r = rng(hash(key) ^ 0x2545f491);
    const { spread, row, tail } = SINK;
    const long = tail * CELL_H;
    return Array.from({ length: drops }, (_, i) => {
      const u = ((i + 0.5) / drops) * 2 - 1;
      const at = from + width / 2 + Math.sign(u) * Math.abs(u) ** 1.2 * width * 0.45;
      const left = Math.round((x + at) / CELL_W - 0.5) * CELL_W - x;
      const lines = (a, b, color) => div().absolute().left(0).top(a * CELL_H).w(2 * CELL_W).h((b - a) * CELL_H)
        .font_family(FONT).text_size(CELL_H).line_height(`${CELL_H}px`).whitespace_nowrap().text_color(color)
        .child(Array.from({ length: b - a }, () => CHARS[Math.floor(r() * CHARS.length)]).join("\n"));
      return div().id(`drop-${key}-${i}`).absolute().left(left).top(top + (down ? H : -long)).w(2 * CELL_W).h(long)
        .transition("top", { delay: Math.round(r() * spread), easing: "linear",
          duration: Math.round(((H + long) / CELL_H) * (row[0] + r() * (row[1] - row[0]))) })
        .children([lines(0, 5, colors.tail), lines(5, tail - 1, colors.body), lines(tail - 1, tail, colors.head)]);
    });
  }

  render(cx) {
    const all = this.list();
    this.watch(cx, all);
    const list = this.cast(cx, all);
    this.land(cx, list);
    const falls = this.waterfall();
    for (const a of list) { // an agent that waits for you keeps its copies: they may be what it waits for
      if (["pouring", "here"].includes(this.phase.get(a.address)) && a.status !== "blocked") {
        this.tend(cx, this.keys.get(a.address) ?? a.address, Math.min(COPIES, this.act(a)?.subs ?? 0));
      }
    }
    const crew = list.filter((a) => this.phase.has(a.address)).map((a) => this.agent(a));
    crew.unshift(...[...this.leaving.values()].map((g) => this.agent(g.a, g))); // under the others
    if (this.streams.size > 60) this.streams.clear();
    if (this.veils.size > 12) this.veils.clear();
    return div().id("root").relative().size_full().overflow_hidden().bg(NIGHT)
      // the reported size is in zoomed px, everything drawn here is zoomed once more
      .on_size_change((size, cx) => { this.width = size.width / (Number(settings()?.zoom) || 1); cx.notify(); })
      .children(falls.back)
      .children(falls.front)
      .children(crew.map((c) => c.under))
      .children(crew.map((c) => c.over));
  }
}
