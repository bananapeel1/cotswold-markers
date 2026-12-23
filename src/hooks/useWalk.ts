"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { pickHeading, type Heading, type NextLegs } from "@/lib/nextLeg";
import { afterTap, type WalkMemory } from "@/lib/legTiming";
import { emptyWalk, readWalk, subscribeWalk, writeWalk } from "@/lib/walkMemory";
import { areSaved, canSave, saveMarkers } from "@/lib/saveMarkers";

const tappedNow = () => {
  const source = new URLSearchParams(window.location.search).get("source");
  return source === "nfc" || source === "qr";
};

/**
 * Which way they are walking and how fast, learned from their taps and kept on
 * this phone. A tap also saves the next few posts, in case the signal goes.
 */
export function useWalk(markerId: string, legs: NextLegs, preview: boolean): { memory: WalkMemory; heading: Heading; saved: boolean } {
  const memory = useSyncExternalStore(subscribeWalk, readWalk, emptyWalk);
  const [saved, setSaved] = useState(false);

  // A real tap teaches pace and direction. Opening the page from a link doesn't.
  useEffect(() => {
    if (preview || !tappedNow()) return;
    const before = readWalk();
    const after = afterTap(before, markerId, legs, Date.now());
    if (after !== before) writeWalk(after);
  }, [markerId, legs, preview]);

  const heading = pickHeading(legs, memory.heading) ?? "bath";
  const next = legs[heading]?.ahead.map((l) => `${l.id} ${l.shortCode}`).join();

  useEffect(() => {
    if (!next || !canSave()) return;
    const posts = next.split(",").map((s) => ({ id: s.split(" ")[0], shortCode: s.split(" ")[1] }));
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    const keep = !preview && tappedNow() && !connection?.saveData;
    let live = true;
    const check = () => areSaved(posts.map((p) => p.shortCode)).then((yes) => (live && setSaved(yes), yes));
    // After the page itself has loaded
    const t = setTimeout(() => {
      check().then((yes) => (yes || !keep ? undefined : saveMarkers(posts).then(check))).catch(() => {});
    }, 4000);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [next, preview]);

  return { memory, heading, saved };
}
