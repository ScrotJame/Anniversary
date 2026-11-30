/**
 * Letters for guests (a wrong code): public/content/guest-letters.txt, one file split into sections.
 *
 *   anything before the first section is a note to the author and never shown
 *   [polaroid]      the bear's polaroid screen
 *   [memories]      the hand-written letter screen
 *   [flowers]       the bouquet (no section: a guest's bouquet is skipped)
 *   [timeline 2]    milestone 2 of timeline.json (same numbering as letters/timeline/02.txt)
 *
 * Paragraphs are separated by a blank line, as in the other letters. Pure functions only (no fs): used by
 * content.ts at build time. Unlike the real letters these ship in the clear: guests read them without a code.
 */

export type GuestLetters = {
  polaroid: string[];
  memories: string[];
  flowers: string[];
  /** Keyed by milestone number (1 = first item of timeline.json). */
  timeline: Record<number, string[]>;
};

const HEADER = /^\[\s*([a-z]+)(?:\s+(\d+))?\s*\]$/i;

/** Text → paragraphs, split on blank lines. */
export function toParagraphs(text: string): string[] {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function parseGuestLetters(text: string): { letters: GuestLetters; warnings: string[] } {
  const letters: GuestLetters = { polaroid: [], memories: [], flowers: [], timeline: {} };
  const warnings: string[] = [];
  /** Where the lines being read go; null before the first section, or under one that is ignored. */
  let target: ((paras: string[]) => void) | null = null;
  let lines: string[] = [];
  const seen = new Set<string>();

  const flush = () => {
    target?.(toParagraphs(lines.join("\n")));
    lines = [];
  };

  for (const line of text.split(/\r?\n/)) {
    const m = HEADER.exec(line.trim());
    if (!m) {
      lines.push(line);
      continue;
    }
    flush();
    const name = m[1].toLowerCase();
    const n = m[2] === undefined ? null : Number(m[2]);
    const header = line.trim();
    const id = n === null ? name : `${name} ${n}`;
    if (seen.has(id)) {
      warnings.push(`${header} appears twice, the later one wins`);
    }
    seen.add(id);
    if ((name === "polaroid" || name === "memories" || name === "flowers") && n === null) {
      target = (paras) => (letters[name] = paras);
    } else if (name === "timeline" && n !== null && n > 0) {
      target = (paras) => (letters.timeline[n] = paras);
    } else {
      warnings.push(`${header} is not a known section (polaroid, memories, flowers, timeline N), ignored`);
      target = null;
    }
  }
  flush();
  return { letters, warnings };
}
