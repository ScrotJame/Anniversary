import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, matchByNumber, orderNumber, parseTimeline, ropeLayout, ROPE, shuffleIcons } from "../src/lib/timeline.ts";

test("parseTimeline keeps valid items with their 1-based order", () => {
  const r = parseTimeline([
    { date: "2025-12-02", title: "Ngày đầu tiên" },
    { date: "Tết 2026", title: "  Đón Tết  " },
  ]);
  assert.deepEqual(r.entries, [
    { order: 1, date: "2025-12-02", title: "Ngày đầu tiên" },
    { order: 2, date: "Tết 2026", title: "Đón Tết" },
  ]);
  assert.equal(r.total, 2);
  assert.deepEqual(r.warnings, []);
});

test("parseTimeline skips items without a title but keeps the numbering", () => {
  const r = parseTimeline([{ title: "Một" }, { date: "2026-01-01" }, "chữ", null, { title: "  " }, { title: "Sáu" }]);
  assert.deepEqual(
    r.entries.map((e) => [e.order, e.title]),
    [
      [1, "Một"],
      [6, "Sáu"],
    ],
  );
  assert.equal(r.total, 6);
  assert.equal(r.warnings.length, 4);
  assert.match(r.warnings[0], /item 2/);
});

test("parseTimeline treats a missing or non-string date as empty", () => {
  const r = parseTimeline([{ title: "A" }, { title: "B", date: 2026 }]);
  assert.deepEqual(
    r.entries.map((e) => e.date),
    ["", ""],
  );
});

test("parseTimeline rejects anything that is not an array", () => {
  for (const raw of [{}, "x", 3, null]) {
    const r = parseTimeline(raw);
    assert.deepEqual(r.entries, []);
    assert.equal(r.total, 0);
    assert.equal(r.warnings.length, 1);
  }
});

test("orderNumber reads the leading number", () => {
  assert.equal(orderNumber("03-hen-ho.svg"), 3);
  assert.equal(orderNumber("03.txt"), 3);
  assert.equal(orderNumber("12_tet.svg"), 12);
  assert.equal(orderNumber("7 ngay.svg"), 7);
  assert.equal(orderNumber("hen-ho.svg"), null);
  assert.equal(orderNumber("00-x.svg"), null);
  assert.equal(orderNumber("3a.svg"), null);
});

/** Deterministic stand-in for Math.random. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}

const show = (r: (string | null)[]) => r.map((x) => x ?? "♥").join(",");

test("shuffleIcons gives every card a different picture when there are enough", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const r = shuffleIcons(["a", "b", "c", "d", "e"], 4, seeded(seed));
    assert.equal(r.length, 4);
    assert.equal(new Set(r).size, 4);
  }
});

test("shuffleIcons mixes in the heart, never two neighbours alike and never two hearts side by side", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const r = shuffleIcons(["a", "b", "c"], 9, seeded(seed));
    assert.equal(r.length, 9);
    for (let i = 1; i < r.length; i++) assert.notEqual(r[i], r[i - 1], `seed ${seed}: ${show(r)}`);
    // each round of four uses the three icons and the heart once
    assert.deepEqual(new Set(r.slice(0, 4)), new Set(["a", "b", "c", null]), `seed ${seed}: ${show(r)}`);
    assert.deepEqual(new Set(r.slice(4, 8)), new Set(["a", "b", "c", null]), `seed ${seed}: ${show(r)}`);
  }
});

test("shuffleIcons is actually random, the heart included", () => {
  const runs = Array.from({ length: 40 }, (_, seed) => shuffleIcons(["a", "b", "c"], 4, seeded(seed + 1)));
  assert.ok(new Set(runs.map(show)).size > 1);
  assert.ok(new Set(runs.map((r) => r.indexOf(null))).size > 1, "the heart lands on different cards");
});

test("shuffleIcons with no icons or a single icon", () => {
  assert.deepEqual(shuffleIcons([], 3), [null, null, null]);
  for (let seed = 1; seed <= 10; seed++) {
    const r = shuffleIcons(["a"], 5, seeded(seed));
    for (let i = 1; i < r.length; i++) assert.notEqual(r[i], r[i - 1], show(r));
  }
  assert.deepEqual(shuffleIcons(["a", "b"], 0), []);
});

test("matchByNumber places files by their number, not their position", () => {
  const r = matchByNumber(["04.txt", "01.txt", "notes.txt"], 4);
  assert.deepEqual(r.files, ["01.txt", null, null, "04.txt"]);
  assert.deepEqual(r.warnings, []);
});

test("matchByNumber keeps the first of duplicates and ignores numbers past count", () => {
  const r = matchByNumber(["02-b.svg", "02-a.svg", "05-x.svg"], 3);
  assert.deepEqual(r.files, [null, "02-a.svg", null]);
  assert.equal(r.warnings.length, 2);
  assert.ok(r.warnings.some((w) => w.includes("02-b.svg")));
  assert.ok(r.warnings.some((w) => w.includes("05-x.svg")));
});

test("formatDate turns ISO dates into DD/MM/YYYY and leaves other text alone", () => {
  assert.equal(formatDate("2025-12-02"), "02/12/2025");
  assert.equal(formatDate("Tết 2026"), "Tết 2026");
  assert.equal(formatDate(""), "");
  assert.equal(formatDate("2025-12-2"), "2025-12-2");
});

test("ropeLayout with no cards is empty", () => {
  const r = ropeLayout(0);
  assert.equal(r.width, 0);
  assert.equal(r.path, "");
  assert.deepEqual(r.anchors, []);
});

test("ropeLayout spaces cards evenly and grows with the count", () => {
  const one = ropeLayout(1);
  const five = ropeLayout(5);
  assert.equal(one.width, 2 * ROPE.margin);
  assert.equal(five.width, 2 * ROPE.margin + 4 * ROPE.spacing);
  assert.equal(five.anchors.length, 5);
  assert.deepEqual(
    five.anchors.map((a) => a.x),
    [130, 350, 570, 790, 1010],
  );
});

test("ropeLayout anchors sit on the rope path and inside its height", () => {
  const r = ropeLayout(6);
  assert.ok(r.path.startsWith("M0,"));
  for (const a of r.anchors) {
    assert.ok(r.path.includes(` ${a.x},${a.y}`), `anchor ${a.x},${a.y} is not a point of the path`);
    assert.ok(a.y >= 0 && a.y <= r.height);
  }
  // heights differ, so the cards hang at different levels
  assert.ok(new Set(r.anchors.map((a) => a.y)).size > 1);
});

test("ropeLayout puts two fairy-light bulbs on every stretch of rope, clear of the pegs", () => {
  assert.deepEqual(ropeLayout(0).bulbs, []);
  const r = ropeLayout(4);
  assert.equal(r.bulbs.length, 2 * (4 + 1));
  for (const b of r.bulbs) {
    assert.ok(b.x > 0 && b.x < r.width, `bulb x ${b.x} is off the rope`);
    for (const a of r.anchors) assert.ok(Math.abs(b.x - a.x) >= 30, `bulb at ${b.x} is under the peg at ${a.x}`);
  }
  // left to right
  assert.deepEqual(
    r.bulbs.map((b) => b.x),
    [...r.bulbs.map((b) => b.x)].sort((p, q) => p - q),
  );
});

test("ropeLayout stretches the rope to a wider screen and keeps the cards centred", () => {
  const r = ropeLayout(4, 1440);
  const content = 2 * ROPE.margin + 3 * ROPE.spacing; // 920
  assert.equal(r.width, 1440);
  assert.ok(r.path.startsWith("M0,"));
  assert.ok(r.path.endsWith(` 1440,${r.path.split(",").at(-1)}`));
  assert.equal(r.anchors[0].x, (1440 - content) / 2 + ROPE.margin);
  assert.equal(r.anchors[0].x + r.anchors[3].x, 1440); // symmetric
  // a narrower screen changes nothing: the rope scrolls instead
  assert.deepEqual(ropeLayout(4, 390), ropeLayout(4));
});

test("ropeLayout keeps bulbs evenly spread on the long end stretches", () => {
  const r = ropeLayout(2, 1600);
  const xs = r.bulbs.map((b) => b.x);
  // never a long dark stretch: the widest gap is the one a peg sits in (about two bulb gaps)
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] <= 160, `gap ${xs[i - 1]} → ${xs[i]} too wide`);
  for (const b of r.bulbs) for (const a of r.anchors) assert.ok(Math.abs(b.x - a.x) >= 30);
  assert.ok(xs[0] < 120 && xs.at(-1)! > 1600 - 120, "bulbs reach out towards both edges");
});

test("ropeLayout is deterministic", () => {
  assert.deepEqual(ropeLayout(4), ropeLayout(4));
});
