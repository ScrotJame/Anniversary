"use client";

import { useCallback, useMemo, useState } from "react";
import { AnimatePresence } from "motion/react";
import type { Content, GiftId, ScreenId } from "@/lib/types";
import { nextGift } from "@/lib/gifts";
import { PHOTO_FOLDERS, unlockTime } from "@/lib/seal";
import { unseal, unsealPhotos } from "@/lib/unseal";
import { MusicProvider } from "./music/MusicProvider";
import MusicPlayer from "./music/MusicPlayer";
import DevtoolsGuard from "./DevtoolsGuard";
import { Backdrop } from "./decor/Backdrop";
import { FLASH_PEAK_MS, ScreenFlash } from "./decor/ScreenFlash";
import EnvelopeScreen, { type EnvelopeLock } from "./screens/EnvelopeScreen";
import GiftsScreen from "./screens/GiftsScreen";
import TimelineScreen from "./screens/TimelineScreen";
import PolaroidScreen from "./screens/PolaroidScreen";
import CollageScreen from "./screens/CollageScreen";
import MemoriesScreen from "./screens/MemoriesScreen";
import FlowerLetterScreen from "./screens/FlowerLetterScreen";
import FinaleScreen from "./screens/FinaleScreen";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** Shopfront outside (envelope, timeline) and inside (gifts). The gifts screen draws its own picture so the
 * gifts can sit on its shelves; the Backdrop only shows the outside one. */
const SHOP_BG = `${BASE}/shop_bg.svg`;
const SHOP_INSIDE_BG = `${BASE}/inside_shop_bg.svg`;

const GIFT_TARGET: Record<GiftId, ScreenId> = {
  letter: "memories",
  bear: "polaroid",
  flowers: "flowers",
};

export default function Experience({ content: initial }: { content: Content }) {
  // Starts without letters/photos in a time-locked build; unsealing fills them in.
  const [content, setContent] = useState(initial);
  const [screen, setScreen] = useState<ScreenId>("envelope");
  const [opened, setOpened] = useState<ReadonlySet<GiftId>>(new Set());
  // Wrong code, carried on anyway: the real photos (samples until they are decrypted), the guest letters.
  // The lock stays, so the envelope asks again.
  const [guest, setGuest] = useState(false);

  const go = (next: ScreenId) => {
    setScreen(next);
    window.scrollTo({ top: 0 });
  };
  const backToGifts = () => go("gifts");

  // Timeline → shop: a burst of light covers the swap instead of the two screens fading through the body's red.
  const [flashing, setFlashing] = useState(false);
  const flashTo = (next: ScreenId) => {
    if (flashing) return;
    setFlashing(true);
    window.setTimeout(() => go(next), FLASH_PEAK_MS);
  };

  /** Without a guest flower letter the bouquet has nothing to show a guest, and only counts as opened. */
  const hasScreen = (gift: GiftId) => gift !== "flowers" || !guest || content.guestLetters.flowers.length > 0;

  /** Opens `gift`, passing over gifts with no screen (marked opened) to the next one, or the shop. */
  const openGift = (gift: GiftId) => {
    const seen = new Set(opened);
    let target: GiftId | null = gift;
    while (target && !hasScreen(target)) {
      seen.add(target);
      target = nextGift(target, seen);
    }
    if (target) seen.add(target);
    setOpened(seen);
    go(target ? GIFT_TARGET[target] : "gifts");
  };

  /** "Tiếp" on a gift's last screen: straight on to the next unopened gift, or back to the shop. */
  const finishGift = (gift: GiftId) => {
    const next = nextGift(gift, opened);
    if (next) openGift(next);
    else backToGifts();
  };

  const restart = () => {
    setOpened(new Set());
    go("envelope");
  };

  const { settings } = content;
  const hasPhotos = PHOTO_FOLDERS.some((folder) => content.photos[folder].length > 0);
  const photos = guest && !hasPhotos ? content.guestPhotos : content.photos;
  const letters = guest ? content.guestLetters : content.letters;
  /** A guest's missing letter shows nothing; the owner's shows the "add a letter" hint. */
  const letterOf = (paragraphs: string[]) => (guest && paragraphs.length === 0 ? null : paragraphs);

  const lockInfo = content.lock;
  /** Guests get the real photos too: only the date lock guards them (seal.ts). */
  const enterAsGuest = useCallback(() => {
    setGuest(true);
    if (!lockInfo) return;
    unsealPhotos(BASE, lockInfo).then(
      (revealed) => setContent((prev) => ({ ...prev, photos: revealed })),
      (err) => console.warn("[guest] photos could not be decrypted, showing the samples", err),
    );
  }, [lockInfo]);
  const unsealContent = useCallback(
    async (password?: string) => {
      if (!lockInfo) return;
      const revealed = await unseal(BASE, lockInfo, password);
      setContent((prev) => ({ ...prev, ...revealed, lock: null }));
      setGuest(false);
    },
    [lockInfo],
  );
  const lock = useMemo<EnvelopeLock | null>(
    () =>
      lockInfo
        ? {
            unlockAt: unlockTime(lockInfo.unlockAt),
            needsPassword: lockInfo.password,
            unseal: unsealContent,
            enterAsGuest,
          }
        : null,
    [lockInfo, unsealContent, enterAsGuest],
  );
  const backgrounds = useMemo(
    () => ({
      ...content.backgrounds,
      envelope: content.backgrounds.envelope ?? SHOP_BG,
      timeline: content.backgrounds.timeline ?? SHOP_BG,
      gifts: undefined,
    }),
    [content.backgrounds],
  );
  const preloadList = useMemo(
    () => [...Object.values(backgrounds), SHOP_INSIDE_BG].filter((s): s is string => Boolean(s)),
    [backgrounds],
  );

  return (
    <MusicProvider songs={content.songs}>
      <Backdrop src={backgrounds[screen]} preload={preloadList} />
      <AnimatePresence mode="wait">
        {screen === "envelope" && (
          <EnvelopeScreen
            key="envelope"
            title={settings.envelopeTitle}
            cardText={guest ? settings.guestCardText : settings.cardText}
            lock={lock}
            onOpened={() => go(content.timeline.length > 0 ? "timeline" : "gifts")}
          />
        )}
        {screen === "timeline" && (
          <TimelineScreen
            key="timeline"
            entries={content.timeline}
            icons={content.timelineIcons}
            letters={letters.timeline}
            onNext={() => flashTo("gifts")}
          />
        )}
        {screen === "gifts" && (
          <GiftsScreen
            key="gifts"
            opened={opened}
            onOpenGift={openGift}
            onFinale={() => go("finale")}
            instant={flashing}
          />
        )}
        {screen === "polaroid" && (
          <PolaroidScreen
            key="polaroid"
            photos={photos.polaroid}
            letter={letterOf(letters.polaroid)}
            onNext={() => go("collage")}
            onBack={backToGifts}
          />
        )}
        {screen === "collage" && <CollageScreen key="collage" photos={photos.collage} onNext={() => finishGift("bear")} />}
        {screen === "memories" && (
          <MemoriesScreen key="memories" photos={photos.memories} letter={letterOf(letters.memories)} onNext={() => finishGift("letter")} />
        )}
        {screen === "flowers" && (
          <FlowerLetterScreen key="flowers" letter={letters.flowers} onNext={() => finishGift("flowers")} />
        )}
        {screen === "finale" && (
          <FinaleScreen
            key="finale"
            photos={photos.finale}
            settings={settings}
            hasBackground={Boolean(backgrounds.finale)}
            onRestart={restart}
          />
        )}
      </AnimatePresence>
      <ScreenFlash show={flashing} onDone={() => setFlashing(false)} />
      <MusicPlayer />
      <DevtoolsGuard />
    </MusicProvider>
  );
}
