export type Song = {
  src: string;
  title: string;
  artist?: string;
};

export type Settings = {
  names: [string, string];
  /** ISO date (YYYY-MM-DD) the relationship started; null hides the day counter. */
  startDate: string | null;
  envelopeTitle: string;
  finaleTitle: string;
  /** Text written on the card shown after the envelope opens. */
  cardText: string;
  /** The card's text for a guest (wrong code). */
  guestCardText: string;
  /**
   * ISO date-time the envelope unlocks, e.g. "2026-12-02T00:00:00+07:00". Until then the site plays
   * music but the envelope stays shut, and letters/photos are shipped time-lock encrypted (see seal.ts).
   * If env UNLOCK_PASS is set at build time, a password is needed on top of that.
   * null or a past date: no lock.
   */
  unlockAt: string | null;
};

/** One milestone on the timeline screen. Public: guests see it too; only its letter is sealed. */
export type TimelineEntry = {
  /** "YYYY-MM-DD" (shown as DD/MM/YYYY) or free text such as "Tết 2026"; "" shows no date. */
  date: string;
  title: string;
};

export type Content = {
  settings: Settings;
  songs: Song[];
  photos: {
    polaroid: string[];
    memories: string[];
    collage: string[];
    finale: string[];
  };
  /** public/content/timeline.json, in order. Empty: the timeline screen is skipped. */
  timeline: TimelineEntry[];
  /** Every image in public/chibi-icon/ (any name): the timeline screen shuffles them onto its cards each visit. */
  timelineIcons: string[];
  /** Each letter is a list of paragraphs. */
  letters: {
    polaroid: string[];
    memories: string[];
    flowers: string[];
    /** One letter per timeline milestone, index-aligned with `timeline`; [] = that milestone has none. */
    timeline: string[][];
  };
  /** Optional full-screen background per screen: public/content/<screen>/background.* */
  backgrounds: Partial<Record<ScreenId, string>>;
  /**
   * Locked build only: the placeholder art (…-mau.*), shown to a guest (wrong code) until the real photos
   * are decrypted, or if that fails. Guests get the real photos too (seal.ts keeps them behind the date
   * lock only). Empty in an unlocked build.
   */
  guestPhotos: Content["photos"];
  /**
   * Locked build only: what a guest reads instead of `letters`, from public/content/guest-letters.txt
   * (see guestLetters.ts). Not secret: it ships in the clear. [] = no letter there. Empty in an unlocked build.
   */
  guestLetters: Content["letters"];
  /** Locked build: photos and letters are empty here and live encrypted in public/sealed/ (see seal.ts). */
  lock: Lock | null;
};

/** How a locked build is locked. */
export type Lock = {
  /** Still date-locked until this ISO date-time; null when the build was made after it. */
  unlockAt: string | null;
  /** The content key is wrapped with a password (env UNLOCK_PASS at build time). */
  password: boolean;
};

export type ScreenId =
  | "envelope"
  | "timeline"
  | "gifts"
  | "polaroid"
  | "collage"
  | "memories"
  | "flowers"
  | "finale";

export type GiftId = "letter" | "bear" | "flowers";
