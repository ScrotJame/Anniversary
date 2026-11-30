/**
 * Per-device memory of the envelope code, kept in localStorage (GitHub Pages has no server to
 * remember anything). A device that got the code right opens by itself next time; one that got it
 * wrong MAX_TRIES times only gets the guest visit. Clearing site data or a private window resets it,
 * so this keeps casual visitors out of the retry loop, not a determined one — the letters stay encrypted either way.
 */

export const MAX_TRIES = 3;

const CODE_KEY = "anniversary:code";
const FAILS_KEY = "anniversary:fails";

export type Remembered = { code: string | null; fails: number };

/** What tapping the envelope does on this device. */
export function lockAction({ code, fails }: Remembered): "auto" | "ask" | "guest" {
  if (code) return "auto";
  return fails >= MAX_TRIES ? "guest" : "ask";
}

// localStorage can be missing or throw (some private modes, storage disabled): then nothing is remembered.
function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // not remembered; the code is simply asked again next time
  }
}

export function readRemembered(): Remembered {
  const fails = Number(read(FAILS_KEY));
  return { code: read(CODE_KEY), fails: Number.isFinite(fails) ? fails : 0 };
}

/** Right code: open by itself from now on. */
export function rememberCode(code: string) {
  write(CODE_KEY, code);
  write(FAILS_KEY, null);
}

/** The saved code stopped working (the password was changed): ask again, without costing a try. */
export function forgetCode() {
  write(CODE_KEY, null);
}

export function recordWrongCode() {
  write(FAILS_KEY, String(readRemembered().fails + 1));
}
