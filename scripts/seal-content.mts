// Locks the letters and photos (see src/lib/seal.ts) while settings.unlockAt is in the future and/or
// env UNLOCK_PASS is set (GitHub secret in CI, .env.local on this machine — never in the repo).
// Runs after sync-private-content before `npm run dev` / `npm run build`; the date lock needs network (drand).
//
//   public/sealed/key.age      photos key + letters key (password-wrapped if UNLOCK_PASS), tlock-encrypted to unlockAt
//   public/sealed/key.enc      …or, with no date lock left, the same two keys as they are
//   public/sealed/letters.enc  letters, AES-GCM (letters key)
//   public/sealed/photos.enc   photo list, AES-GCM (photos key)
//   public/sealed/<hex>.enc    each photo, AES-GCM (photos key)
//
// The photos key is never password-wrapped: guests (a wrong code) see the real photos once the date lock is
// gone, with the guest letters (public/content/guest-letters.txt) instead of these.
//
// It also records which plaintext files the build must drop from out/ (scripts/strip-sealed.mjs).
// With neither lock, it removes public/sealed/ and the build is a normal one.
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import tlock from "tlock-js";
import { loadContent } from "../src/lib/content.ts";
import {
  KEY_BYTES,
  KEY_FILE,
  LETTERS_FILE,
  PHOTOS_FILE,
  PHOTO_FOLDERS,
  SEALED_DIR,
  TLOCK_KEY_FILE,
  encryptBytes,
  importKey,
  lockFor,
  packKeys,
  unlockTime,
  wrapKey,
  type SealedPhotos,
} from "../src/lib/seal.ts";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const OUT_DIR = path.join(PUBLIC, SEALED_DIR);
const STATE_FILE = path.join(ROOT, "node_modules", ".cache", "sealed-build.json");

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

function writeState(state: object) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

/** "/content/polaroid/01%20a.jpg" → "content/polaroid/01 a.jpg" (relative to public/ and out/) */
const urlToRel = (url: string) => decodeURIComponent(url.replace(/^\//, ""));

fs.rmSync(OUT_DIR, { recursive: true, force: true });

const content = loadContent({ reveal: true });
const password = (process.env.UNLOCK_PASS ?? "").trim();
// The envelope asks for a 4-digit code (src/components/PinInput.tsx): anything else could never be typed in.
if (password !== "" && !/^\d{4}$/.test(password)) {
  console.error("[seal-content] UNLOCK_PASS must be exactly 4 digits, e.g. 2112");
  process.exit(1);
}
// --dev (npm run dev): no date lock, so the envelope opens right away; the password still applies.
const dev = process.argv.includes("--dev");
const lock = lockFor(dev ? null : content.settings.unlockAt, password !== "");

if (!lock) {
  writeState({ sealed: false });
  const { unlockAt } = content.settings;
  const why = dev ? " (dev: date lock off)" : unlockAt ? ` (unlockAt ${unlockAt} has passed)` : "";
  console.log(`[seal-content] not locked${why}, no UNLOCK_PASS`);
  process.exit(0);
}

const photosRaw = new Uint8Array(randomBytes(KEY_BYTES));
const lettersRaw = new Uint8Array(randomBytes(KEY_BYTES));
const photosKey = await importKey(photosRaw);
const lettersKey = await importKey(lettersRaw);
fs.mkdirSync(OUT_DIR, { recursive: true });

const strip: string[] = ["content/letters"];
const photos = {} as SealedPhotos;
for (const folder of PHOTO_FOLDERS) {
  photos[folder] = [];
  for (const url of content.photos[folder]) {
    const rel = urlToRel(url);
    const file = `${randomBytes(12).toString("hex")}.enc`;
    const bytes = new Uint8Array(fs.readFileSync(path.join(PUBLIC, rel)));
    fs.writeFileSync(path.join(OUT_DIR, file), await encryptBytes(photosKey, bytes));
    photos[folder].push({ file, type: MIME[path.extname(rel).toLowerCase()] ?? "application/octet-stream" });
    strip.push(rel);
  }
}

const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
fs.writeFileSync(path.join(OUT_DIR, PHOTOS_FILE), await encryptBytes(photosKey, json(photos)));
fs.writeFileSync(path.join(OUT_DIR, LETTERS_FILE), await encryptBytes(lettersKey, json(content.letters)));

const inner = packKeys(photosRaw, lock.password ? await wrapKey(lettersRaw, password) : lettersRaw);
let round: number | null = null;
if (lock.unlockAt) {
  const client = tlock.mainnetClient();
  round = tlock.roundAt(unlockTime(lock.unlockAt)!, await client.chain().info());
  fs.writeFileSync(path.join(OUT_DIR, TLOCK_KEY_FILE), await tlock.timelockEncrypt(round, tlock.Buffer.from(inner), client));
} else {
  fs.writeFileSync(path.join(OUT_DIR, KEY_FILE), inner);
}

writeState({ sealed: true, ...lock, round, strip });
const count = PHOTO_FOLDERS.reduce((n, f) => n + photos[f].length, 0);
const how = [lock.unlockAt && `until ${lock.unlockAt} (drand round ${round})`, lock.password && "with password"];
console.log(`[seal-content] locked ${how.filter(Boolean).join(" + ")}: ${count} photo(s) + letters`);
