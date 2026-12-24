import test from "node:test";
import assert from "node:assert/strict";
import { assign, seat, seatBeside, FIGURES } from "../mods/matrix-falls/cast.js";

const NOW = 1_800_000_000_000;
const DAY = 24 * 3600 * 1000;

test("four agents get four different figures, the fifth doubles one", () => {
  const crew = ["a", "b", "c", "d", "e"].map((address) => ({ address }));
  for (let i = 0; i < 50; i++) {
    const { who } = assign({}, crew, NOW);
    assert.equal(new Set(crew.slice(0, 4).map((a) => who.get(a.address))).size, FIGURES.length);
    assert.ok(FIGURES.includes(who.get("e")));
  }
});

test("a session keeps its figure after an idle spell, with others around", () => {
  const first = assign({}, [{ address: "t1", session: "S" }], NOW);
  const others = assign(first.saved, [{ address: "t2" }, { address: "t3" }], NOW + 1000);
  const back = assign(others.saved, [{ address: "t2" }, { address: "t1", session: "S" }], NOW + 2 * DAY);
  assert.equal(back.who.get("t1"), first.who.get("t1"));
});

test("a new session in the same terminal draws again", () => {
  const first = assign({}, [{ address: "t1", session: "S" }], NOW, () => 0);
  const second = assign(first.saved, [{ address: "t1", session: "S2" }], NOW, () => 0.99);
  assert.equal(first.who.get("t1"), "suit");
  assert.equal(second.who.get("t1"), "bald");
});

test("a draw made before the session is known moves to it", () => {
  const first = assign({}, [{ address: "t1" }], NOW);
  const known = assign(first.saved, [{ address: "t1", session: "S" }], NOW);
  assert.equal(known.who.get("t1"), first.who.get("t1"));
  assert.deepEqual(Object.keys(known.saved), ["s:S"]);
});

test("nothing to save when nothing changed; old and broken draws are dropped", () => {
  const first = assign({}, [{ address: "t1" }], NOW);
  assert.equal(assign(first.saved, [{ address: "t1" }], NOW + 1000).dirty, false);
  const junk = { "t:old": { who: "collar", seen: NOW - 15 * DAY }, "t:odd": { who: "nobody", seen: NOW }, "t:null": null };
  assert.deepEqual(assign(junk, [], NOW).saved, {});
});

test("newcomers fill the widest gap and keep apart", () => {
  const taken = [];
  for (let i = 0; i < 7; i++) taken.push(seat(taken));
  assert.equal(taken[0], 0.5);
  assert.deepEqual([...taken].sort(), [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]);
  assert.equal(seat([0.25, 0.75]), 0.5); // a place someone left is free again
});

test("a child agent comes in beside its parent, or in the nearest gap with room", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  near(seatBeside(0.5, [0.5], 0.1, () => 0), 0.6);
  near(seatBeside(0.5, [0.5, 0.6], 0.1), 0.4);
  near(seatBeside(0.5, [0.5, 0.375, 0.625, 0.25, 0.9], 0.11), 0.7625); // both sides taken
  near(seatBeside(0.5, [0.5], 0.7, () => 0), 0.25); // too narrow for a place beside it
});
