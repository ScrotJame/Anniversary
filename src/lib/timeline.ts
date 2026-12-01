/**
 * Timeline milestones: public/content/timeline.json, icons from public/chibi-icon shuffled onto the cards, and a
 * letter per milestone in public/content/letters/timeline/NN.txt, matched by the number NN (1 = first item).
 * Pure functions only (no fs, no React): used by content.ts at build time and by the timeline screen.
 */

export type ParsedEntry = { order: number; date: string; title: string };
export type ParsedTimeline = { entries: ParsedEntry[]; total: number; warnings: string[] };

/**
 * Valid items of timeline.json. `order` is the item's 1-based position in the file and stays the same when
 * an earlier item is skipped, so icons and letters keep matching. `total` is the number of items in the file.
 */
export function parseTimeline(raw: unknown): ParsedTimeline {
  if (!Array.isArray(raw)) {
    return { entries: [], total: 0, warnings: ["timeline.json is not a JSON array, no timeline"] };
  }
  const entries: ParsedEntry[] = [];
  const warnings: string[] = [];
  raw.forEach((item: unknown, i) => {
    const order = i + 1;
    const fields = typeof item === "object" && item !== null ? (item as { title?: unknown; date?: unknown }) : {};
    const title = typeof fields.title === "string" ? fields.title.trim() : "";
    if (!title) {
      warnings.push(`timeline.json item ${order} has no "title", skipped`);
      return;
    }
    const date = typeof fields.date === "string" ? fields.date.trim() : "";
    entries.push({ order, date, title });
  });
  return { entries, total: raw.length, warnings };
}

/** "03-hen-ho.txt" → 3, "03.txt" → 3; no leading number (or 0) → null. */
export function orderNumber(fileName: string): number | null {
  const m = /^(\d+)(?=[-_.\s]|$)/.exec(fileName);
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 ? n : null;
}

/**
 * One picture per card, picked at random from `icons` plus the heart (null), which counts as one more icon.
 * The pool is reshuffled for each round, so every picture is used once before any repeats, and two
 * neighbouring cards never share one: no two hearts side by side either. No icons: every card is a heart.
 */
export function shuffleIcons<T>(icons: readonly T[], count: number, random: () => number = Math.random): (T | null)[] {
  if (icons.length === 0) return Array.from({ length: count }, () => null);
  const out: (T | null)[] = [];
  while (out.length < count) {
    const round: (T | null)[] = [...icons, null];
    for (let i = round.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [round[i], round[j]] = [round[j], round[i]];
    }
    // a new round must not start with the icon the last one ended on
    if (round.length > 1 && round[0] === out[out.length - 1]) [round[0], round[1]] = [round[1], round[0]];
    out.push(...round);
  }
  return out.slice(0, count);
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * files[i] is the file numbered i + 1, or null. Files without a number are ignored silently; a number past
 * `count`, or a second file with the same number (the first in natural order wins), gives a warning.
 */
export function matchByNumber(fileNames: string[], count: number): { files: (string | null)[]; warnings: string[] } {
  const files: (string | null)[] = Array.from({ length: count }, () => null);
  const warnings: string[] = [];
  for (const name of [...fileNames].sort(collator.compare)) {
    const n = orderNumber(name);
    if (n === null) continue;
    if (n > count) {
      warnings.push(`${name}: there is no milestone ${n} (timeline.json has ${count}), ignored`);
      continue;
    }
    const taken = files[n - 1];
    if (taken !== null) {
      warnings.push(`${name}: milestone ${n} already uses ${taken}, ignored`);
      continue;
    }
    files[n - 1] = name;
  }
  return { files, warnings };
}

/** "2025-12-02" → "02/12/2025"; anything else (e.g. "Tết 2026") is shown as written. */
export function formatDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : date;
}

export type RopePoint = { x: number; y: number };
export type RopeLayout = {
  width: number;
  height: number;
  path: string;
  /** Peg position of each card. */
  anchors: RopePoint[];
  /** Fairy-light bulbs on the rope, two per stretch between pegs (and the ends), left to right. */
  bulbs: RopePoint[];
};

/** Rope geometry in px: card spacing, space before the first/after the last card, wave centre and size. */
export const ROPE = { spacing: 220, margin: 130, baseY: 60, amplitude: 34, height: 110 } as const;

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Point at `t` on the cubic Bézier p1 → p2 with controls c1, c2. */
function bezier(p1: RopePoint, c1: RopePoint, c2: RopePoint, p2: RopePoint, t: number): RopePoint {
  const u = 1 - t;
  const at = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: r1(at(p1.x, c1.x, c2.x, p2.x)), y: r1(at(p1.y, c1.y, c2.y, p2.y)) };
}

/** About this far apart, bulbs sit evenly along the rope: two between neighbouring pegs. */
const BULB_GAP = ROPE.spacing / 3;

/**
 * The wavy rope the cards hang from: one anchor (peg position) per card, and an SVG path through every
 * anchor (Catmull-Rom turned into cubic Béziers), running off both ends, with fairy-light bulbs spread
 * evenly along each stretch (at least two). With `minWidth` (the screen width) larger than the cards need,
 * the rope stretches edge to edge and the cards stay centred. Deterministic, so server and client agree.
 */
export function ropeLayout(count: number, minWidth = 0): RopeLayout {
  if (count <= 0) return { width: 0, height: ROPE.height, path: "", anchors: [], bulbs: [] };
  const content = 2 * ROPE.margin + (count - 1) * ROPE.spacing;
  const width = Math.max(content, Math.floor(minWidth));
  const offset = (width - content) / 2;
  const anchors: RopePoint[] = Array.from({ length: count }, (_, i) => ({
    x: r1(offset + ROPE.margin + i * ROPE.spacing),
    y: r1(ROPE.baseY + ROPE.amplitude * Math.sin(i * 2.1 + 0.8)),
  }));
  const points: RopePoint[] = [
    { x: 0, y: r1(ROPE.baseY - ROPE.amplitude * 0.8) },
    ...anchors,
    { x: width, y: r1(ROPE.baseY - ROPE.amplitude * 0.6) },
  ];
  let path = `M${points[0].x},${points[0].y}`;
  const bulbs: RopePoint[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    const c1 = { x: r1(p1.x + (p2.x - p0.x) / 6), y: r1(p1.y + (p2.y - p0.y) / 6) };
    const c2 = { x: r1(p2.x - (p3.x - p1.x) / 6), y: r1(p2.y - (p3.y - p1.y) / 6) };
    path += ` C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`;
    const n = Math.max(2, Math.round((p2.x - p1.x) / BULB_GAP) - 1);
    for (let k = 1; k <= n; k++) bulbs.push(bezier(p1, c1, c2, p2, k / (n + 1)));
  }
  return { width, height: ROPE.height, path, anchors, bulbs };
}
