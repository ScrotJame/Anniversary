import type { Content, Lock } from "./types";
import {
  KEY_FILE,
  LETTERS_FILE,
  PHOTOS_FILE,
  PHOTO_FOLDERS,
  SEALED_DIR,
  TLOCK_KEY_FILE,
  decryptBytes,
  importKey,
  unpackKeys,
  unwrapKey,
  type SealedPhotos,
} from "./seal";

/** drand has not published the unlock round yet (the device clock is ahead, or it's a few seconds early). */
export class TooEarlyError extends Error {}
/** Anything but the right password. */
export class WrongPasswordError extends Error {}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function decryptJson<T>(key: CryptoKey, url: string): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await decryptBytes(key, await fetchBytes(url)))) as T;
}

/** Remembers a successful result; a failure is forgotten so the next call tries again. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    pending ??= load().catch((err) => {
      pending = null;
      throw err;
    });
    return pending;
  };
}

async function fetchOuterKey(dir: string, lock: Lock): Promise<Uint8Array> {
  if (!lock.unlockAt) return fetchBytes(`${dir}/${KEY_FILE}`);
  const res = await fetch(`${dir}/${TLOCK_KEY_FILE}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${TLOCK_KEY_FILE}: HTTP ${res.status}`);
  const armored = await res.text();
  const { timelockDecrypt, mainnetClient } = await import("tlock-js");
  try {
    return new Uint8Array(await timelockDecrypt(armored, mainnetClient()));
  } catch (err) {
    if (/too early/i.test((err as Error).message)) throw new TooEarlyError();
    throw err;
  }
}

/** The key file with the date lock removed; kept after the first success so password retries skip drand. */
let outerKey: (() => Promise<Uint8Array>) | null = null;
/** Decrypted photos (blob: URLs), shared by the guest visit and a later right code. */
let photos: (() => Promise<Content["photos"]>) | null = null;

function keys(dir: string, lock: Lock) {
  outerKey ??= once(() => fetchOuterKey(dir, lock));
  return outerKey().then(unpackKeys);
}

/** Lifts the date lock and decrypts the photos (blob: URLs). No password needed: guests see them too. */
export function unsealPhotos(base: string, lock: Lock): Promise<Content["photos"]> {
  const dir = `${base}/${SEALED_DIR}`;
  photos ??= once(async () => {
    const key = await importKey((await keys(dir, lock)).photosKey);
    const list = await decryptJson<SealedPhotos>(key, `${dir}/${PHOTOS_FILE}`);
    const found = {} as Content["photos"];
    await Promise.all(
      PHOTO_FOLDERS.map(async (folder) => {
        found[folder] = await Promise.all(
          list[folder].map(async ({ file, type }) => {
            const bytes = await decryptBytes(key, await fetchBytes(`${dir}/${file}`));
            return URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
          }),
        );
      }),
    );
    return found;
  });
  return photos();
}

/**
 * Browser side of seal.ts: lifts the date lock (drand beacon), then the password, then decrypts the letters
 * and the photos. Throws TooEarlyError or WrongPasswordError.
 */
export async function unseal(
  base: string,
  lock: Lock,
  password?: string,
): Promise<Pick<Content, "letters" | "photos">> {
  const dir = `${base}/${SEALED_DIR}`;
  let raw = (await keys(dir, lock)).lettersKey;
  if (lock.password) {
    try {
      raw = await unwrapKey(raw, password ?? "");
    } catch {
      throw new WrongPasswordError();
    }
  }
  const letters = await decryptJson<Content["letters"]>(await importKey(raw), `${dir}/${LETTERS_FILE}`);
  return { letters, photos: await unsealPhotos(base, lock) };
}
