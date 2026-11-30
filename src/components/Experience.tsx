"use client";

import { useCallback, useMemo, useState } from "react";
import { AnimatePresence } from "motion/react";
import type { Content, GiftId, ScreenId } from "@/lib/types";
import { nextGift } from "@/lib/gifts";
import { unlockTime } from "@/lib/seal";
import { unseal } from "@/lib/unseal";
import { MusicProvider } from "./music/MusicProvider";
import MusicPlayer from "./music/MusicPlayer";
import DevtoolsGuard from "./DevtoolsGuard";
import { Backdrop } from "./decor/Backdrop";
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
  // Wrong code, carried on anyway: sample photos, no letters. The lock stays, so the envelope asks again.
  const [guest, setGuest] = useState(false);

  const go = (next: ScreenId) => {
    setScreen(next);
    window.scrollTo({ top: 0 });
  };
  const backToGifts = () => go("gifts");

  /** A guest has no flower letter, so the bouquet has nothing to show and only counts as opened. */
  const hasScreen = (gift: GiftId) => gift !== "flowers" || !guest;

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
  const photos = guest ? content.guestPhotos : content.photos;
  const letters = guest ? null : content.letters;

  const lockInfo = content.lock;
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
            enterAsGuest: () => setGuest(true),
          }
        : null,
    [lockInfo, unsealContent],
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
            cardText={settings.cardText}
            lock={lock}
            onOpened={() => go(content.timeline.length > 0 ? "timeline" : "gifts")}
          />
        )}
        {screen === "timeline" && (
          <TimelineScreen
            key="timeline"
            entries={content.timeline}
            letters={letters?.timeline ?? null}
            onNext={() => go("gifts")}
          />
        )}
        {screen === "gifts" && (
          <GiftsScreen key="gifts" opened={opened} onOpenGift={openGift} onFinale={() => go("finale")} />
        )}
        {screen === "polaroid" && (
          <PolaroidScreen
            key="polaroid"
            photos={photos.polaroid}
            letter={letters?.polaroid ?? null}
            onNext={() => go("collage")}
            onBack={backToGifts}
          />
        )}
        {screen === "collage" && <CollageScreen key="collage" photos={photos.collage} onNext={() => finishGift("bear")} />}
        {screen === "memories" && (
          <MemoriesScreen key="memories" photos={photos.memories} letter={letters?.memories ?? null} onNext={() => finishGift("letter")} />
        )}
        {screen === "flowers" && letters && (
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
      <MusicPlayer />
      <DevtoolsGuard />
    </MusicProvider>
  );
}
