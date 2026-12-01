import fs from "node:fs";
import path from "node:path";
import type { Content, ScreenId, Settings, Song, TimelineEntry } from "./types";
// explicit .ts extensions: scripts/seal-content.mts imports this file with plain Node
import { isBackground, pickBackground } from "./background.ts";
import { PHOTO_FOLDERS, lockFor } from "./seal.ts";
import { matchByNumber, parseTimeline } from "./timeline.ts";
import { parseGuestLetters, toParagraphs } from "./guestLetters.ts";

/**
 * Reads everything under public/content/ at build time (and on every request in dev).
 * Add or remove files there — no code changes needed.
 */

const CONTENT_DIR = path.join(process.cwd(), "public", "content");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg"]);
const AUDIO_EXT = new Set([".mp3", ".m4a", ".ogg", ".wav"]);
const TEXT_EXT = new Set([".txt"]);
/** Timeline icons live outside public/content/ (they are not private). */
const ICON_DIR = path.join(process.cwd(), "public", "chibi-icon");
const TIMELINE_LETTERS = path.join(CONTENT_DIR, "letters", "timeline");

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const DEFAULT_SETTINGS: Settings = {
  names: ["Anh", "Em"],
  startDate: null,
  envelopeTitle: "Happy 1 Year Anniversary, My Lover!",
  finaleTitle: "HAPPY ANNIVERSARY",
  cardText: "Kỉ niệm 1 năm của chúng ta",
  guestCardText: "Kỉ niệm 1 năm của chúng mình",
  unlockAt: null,
};

function warn(message: string) {
  console.warn(`[content] ${message}`);
}

/** File names in `dir` with one of `exts`, in natural order; [] when the folder is missing. */
function readDir(dir: string, exts: Set<string>): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isFile() && !d.name.startsWith("."))
    .map((d) => d.name)
    .filter((name) => exts.has(path.extname(name).toLowerCase()))
    .sort(collator.compare);
}

function listFiles(folder: string, exts: Set<string>): string[] {
  const dir = path.join(CONTENT_DIR, folder);
  if (!fs.existsSync(dir)) {
    warn(`missing folder public/content/${folder}/`);
    return [];
  }
  const files = readDir(dir, exts);
  if (files.length === 0) warn(`public/content/${folder}/ has no usable files`);
  return files;
}

function toUrl(folder: string, name: string): string {
  return `${BASE}/content/${folder}/${encodeURIComponent(name)}`;
}

/** Placeholder art shipped with the repo, e.g. "01-mau.svg". */
const SAMPLE = /-mau\.[a-z]+$/i;

/** Real photos replace the samples; samples only show when a folder has nothing else. background.* is never a photo. */
function images(folder: string): string[] {
  const files = listFiles(folder, IMAGE_EXT).filter((name) => !isBackground(name));
  const real = files.filter((name) => !SAMPLE.test(name));
  return (real.length > 0 ? real : files).map((name) => toUrl(folder, name));
}

const NO_PHOTOS: Content["photos"] = { polaroid: [], memories: [], collage: [], finale: [] };

/**
 * Placeholder art only, shown to guests of a locked build while (or if not) the real photos are decrypted.
 * A folder with none borrows every other folder's.
 */
function guestPhotos(): Content["photos"] {
  const found = { ...NO_PHOTOS };
  for (const folder of PHOTO_FOLDERS) {
    found[folder] = listFiles(folder, IMAGE_EXT)
      .filter((name) => SAMPLE.test(name) && !isBackground(name))
      .map((name) => toUrl(folder, name));
  }
  const all = PHOTO_FOLDERS.flatMap((folder) => found[folder]);
  for (const folder of PHOTO_FOLDERS) if (found[folder].length === 0) found[folder] = all;
  return found;
}

const SCREENS: ScreenId[] = ["envelope", "timeline", "gifts", "polaroid", "collage", "memories", "flowers", "finale"];

/** public/content/<screen>/background.* for each screen that has one. Missing folders are fine (no warning). */
function backgrounds(): Content["backgrounds"] {
  const found: Content["backgrounds"] = {};
  for (const screen of SCREENS) {
    const dir = path.join(CONTENT_DIR, screen);
    if (!fs.existsSync(dir)) continue;
    const names = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile() && IMAGE_EXT.has(path.extname(d.name).toLowerCase()))
      .map((d) => d.name);
    const file = pickBackground(names);
    if (file) found[screen] = toUrl(screen, file);
  }
  return found;
}

/** "01 - Perfect - Ed Sheeran.mp3" → { title: "Perfect", artist: "Ed Sheeran" } */
export function parseSongName(fileName: string): Omit<Song, "src"> {
  const base = fileName.slice(0, fileName.length - path.extname(fileName).length);
  const withoutOrder = base.replace(/^\d+\s*[-_.)]?\s*/, "").trim() || base;
  const [title, ...rest] = withoutOrder.split(" - ").map((s) => s.trim());
  const artist = rest.join(" - ");
  return artist ? { title, artist } : { title };
}

function songs(): Song[] {
  return listFiles("music", AUDIO_EXT).map((name) => ({
    src: toUrl("music", name),
    ...parseSongName(name),
  }));
}

/** A letter file: paragraphs separated by a blank line. */
function paragraphs(file: string): string[] {
  return toParagraphs(fs.readFileSync(file, "utf8"));
}

const NO_LETTERS: Content["letters"] = { polaroid: [], memories: [], flowers: [], timeline: [] };

/**
 * public/content/guest-letters.txt, for guests of a locked build. Lives outside letters/ on purpose: those are
 * stripped from the build and must never appear in the page, while these are shown to anyone.
 * `orders`: the timeline.json position of each milestone shown, so `[timeline N]` lands on milestone N.
 */
function guestLetters(orders: number[]): Content["letters"] {
  const file = path.join(CONTENT_DIR, "guest-letters.txt");
  if (!fs.existsSync(file)) {
    warn("missing public/content/guest-letters.txt, guests get no letters");
    return { ...NO_LETTERS, timeline: orders.map(() => []) };
  }
  const { letters, warnings } = parseGuestLetters(fs.readFileSync(file, "utf8"));
  for (const w of warnings) warn(`guest-letters.txt: ${w}`);
  for (const n of Object.keys(letters.timeline).map(Number)) {
    if (!orders.includes(n)) warn(`guest-letters.txt: [timeline ${n}] has no milestone ${n} in timeline.json, ignored`);
  }
  return {
    polaroid: letters.polaroid,
    memories: letters.memories,
    flowers: letters.flowers,
    timeline: orders.map((n) => letters.timeline[n] ?? []),
  };
}

function letter(name: string): string[] {
  const file = path.join(CONTENT_DIR, "letters", `${name}.txt`);
  if (!fs.existsSync(file)) {
    warn(`missing letter public/content/letters/${name}.txt`);
    return [];
  }
  return paragraphs(file);
}

/** Every image in public/chibi-icon/, whatever its name; the timeline screen picks among them at random. */
function timelineIcons(): string[] {
  return readDir(ICON_DIR, IMAGE_EXT).map((name) => `${BASE}/chibi-icon/${encodeURIComponent(name)}`);
}

/**
 * public/content/timeline.json plus letters/timeline/NN.txt, matched by NN (see src/lib/timeline.ts).
 * No timeline.json: no timeline, no warning.
 */
function timeline(): { entries: TimelineEntry[]; letters: string[][]; orders: number[] } {
  const none = { entries: [], letters: [], orders: [] };
  const file = path.join(CONTENT_DIR, "timeline.json");
  if (!fs.existsSync(file)) return none;
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    warn(`timeline.json is not valid JSON (${(err as Error).message}), no timeline`);
    return none;
  }
  const { entries, total, warnings } = parseTimeline(raw);
  const letterFiles = matchByNumber(readDir(TIMELINE_LETTERS, TEXT_EXT), total);
  for (const w of warnings) warn(w);
  for (const w of letterFiles.warnings) warn(`public/content/letters/timeline/${w}`);
  return {
    entries: entries.map(({ date, title }) => ({ date, title })),
    letters: entries.map(({ order }) => {
      const name = letterFiles.files[order - 1];
      return name ? paragraphs(path.join(TIMELINE_LETTERS, name)) : [];
    }),
    orders: entries.map(({ order }) => order),
  };
}

function settings(): Settings {
  const file = path.join(CONTENT_DIR, "settings.json");
  if (!fs.existsSync(file)) {
    warn("missing public/content/settings.json, using defaults");
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...raw };
  } catch (err) {
    warn(`settings.json is not valid JSON (${(err as Error).message}), using defaults`);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Everything the site shows. In a locked build (unlockAt in the future and/or env UNLOCK_PASS set) the
 * photos and letters are left out — they are served encrypted from public/sealed/ instead — unless
 * `reveal` is set, which only the seal script does.
 */
export function loadContent({ reveal = false }: { reveal?: boolean } = {}): Content {
  const s = settings();
  // `next dev` skips the date lock (predev seals with --dev to match); the password still applies.
  const unlockAt = process.env.NODE_ENV === "development" ? null : s.unlockAt;
  const lock = reveal ? null : lockFor(unlockAt, Boolean(process.env.UNLOCK_PASS));
  const sealed = lock !== null;
  const milestones = timeline();
  return {
    settings: s,
    songs: songs(),
    photos: sealed
      ? NO_PHOTOS
      : {
          polaroid: images("polaroid"),
          memories: images("memories"),
          collage: images("collage"),
          finale: images("finale"),
        },
    timeline: milestones.entries,
    timelineIcons: milestones.entries.length > 0 ? timelineIcons() : [],
    letters: sealed
      ? NO_LETTERS
      : {
          polaroid: letter("polaroid"),
          memories: letter("memories"),
          flowers: letter("flowers"),
          timeline: milestones.letters,
        },
    backgrounds: backgrounds(),
    guestPhotos: sealed ? guestPhotos() : NO_PHOTOS,
    guestLetters: sealed ? guestLetters(milestones.orders) : NO_LETTERS,
    lock,
  };
}
