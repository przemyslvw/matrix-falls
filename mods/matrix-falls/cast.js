// matrix-falls: who plays whom. Every session draws a figure at random when it first shows up and keeps
// it until the session ends, through idle spells and Herdr restarts. Nobody doubles while a figure is free.
// A Claude agent with the hook is known by its session, so a new session or /clear draws again; the
// others are known by their terminal.

export const FIGURES = ["suit", "curls", "collar", "bald"];
const KEEP = 14 * 24 * 3600 * 1000; // forget a draw nobody has shown for this long
const TOUCH = 3600 * 1000; // how often a draw in use is marked as seen

// saved: { "s:<session>" | "t:<terminal>": { who, seen } }, crew: [{ address, session? }] in the falls now.
// Returns the figure per address, the draws to keep, and whether they changed.
export function assign(saved, crew, now = Date.now(), random = Math.random) {
  const next = {};
  let dirty = false;
  for (const [k, v] of Object.entries(saved ?? {})) {
    if (FIGURES.includes(v?.who) && now - (v.seen ?? 0) <= KEEP) next[k] = v; else dirty = true;
  }
  const who = new Map();
  const drawn = [];
  for (const { address, session } of crew) {
    const terminal = `t:${address}`, key = session ? `s:${session}` : terminal;
    // drawn before its session was known: the draw moves to the session
    if (session && next[terminal]) {
      next[key] ??= next[terminal];
      delete next[terminal];
      dirty = true;
    }
    const entry = next[key];
    if (!entry) { drawn.push({ address, key }); continue; }
    if (now - entry.seen > TOUCH) { next[key] = { ...entry, seen: now }; dirty = true; }
    who.set(address, entry.who);
  }
  for (const { address, key } of drawn) {
    const count = (f) => [...who.values()].filter((x) => x === f).length;
    const least = Math.min(...FIGURES.map(count));
    const pool = FIGURES.filter((f) => count(f) === least);
    const f = pool[Math.floor(random() * pool.length)];
    who.set(address, f);
    next[key] = { who: f, seen: now };
    dirty = true;
  }
  return { who, saved: next, dirty };
}

// Where a newcomer comes in, as a share of the falls' width: the middle of the widest free gap, so that
// nobody already there has to move. `taken` are the others' places; equal gaps are drawn from.
export function seat(taken, random = Math.random) {
  const at = [0, ...[...taken].sort((a, b) => a - b), 1];
  if (at.length === 2) return 0.5;
  const gaps = at.slice(1).map((to, i) => ({ mid: (at[i] + to) / 2, size: to - at[i] }));
  const widest = Math.max(...gaps.map((g) => g.size));
  const pool = gaps.filter((g) => g.size > widest - 1e-6);
  return pool[Math.floor(random() * pool.length)].mid;
}

// The place of an agent started by another one: beside its parent (`step`, a share of the width, away) or
// else in the nearest gap that is wide enough.
export function seatBeside(parent, taken, step, random = Math.random) {
  const others = [...taken];
  const room = (f) => f >= step / 2 && f <= 1 - step / 2 && others.every((g) => Math.abs(g - f) >= step * 0.6);
  const at = [...others].sort((a, b) => a - b);
  const mids = at.slice(1).map((to, i) => (at[i] + to) / 2);
  const free = [parent + step, parent - step, ...mids, at[0] - step, at[at.length - 1] + step].filter(room);
  if (!free.length) return seat(others, random);
  const near = Math.min(...free.map((f) => Math.abs(f - parent)));
  const pool = free.filter((f) => Math.abs(f - parent) < near + 1e-6);
  return pool[Math.floor(random() * pool.length)];
}
