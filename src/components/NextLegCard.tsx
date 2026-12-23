"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { pickHeading, type Heading, type NextLegs } from "@/lib/nextLeg";
import {
  afterTap, arrival, climbText, clock, daylight, duration, groundText, miles, type Ground,
} from "@/lib/legTiming";
import FurtherOn from "@/components/FurtherOn";
import LegStrip from "@/components/LegStrip";
import type { Walk } from "@/lib/legWalk";
import { seasonFor } from "@/lib/markerPainting";
import { useWeather } from "@/hooks/useWeather";
import { emptyWalk, readWalk, subscribeWalk, writeWalk } from "@/lib/walkMemory";
import { areSaved, canSave, groundUrl, saveMarkers } from "@/lib/saveMarkers";
import { patientFetch } from "@/lib/patientFetch";

const NAMES: Record<Heading, string> = { bath: "Bath", campden: "Chipping Campden" };

// The clock, by the half minute. 0 on the server: the page is cached for everyone.
const HALF_MIN = 30_000;
const tick = () => Math.floor(Date.now() / HALF_MIN) * HALF_MIN;
const everyHalfMinute = (cb: () => void) => {
  const t = setInterval(cb, HALF_MIN);
  document.addEventListener("visibilitychange", cb);
  return () => {
    clearInterval(t);
    document.removeEventListener("visibilitychange", cb);
  };
};

// Folded away on one marker page, it stays folded on the next
const FOLD = "tt-next-folded";
const rememberFold = (open: boolean) => {
  try {
    if (open) localStorage.removeItem(FOLD);
    else localStorage.setItem(FOLD, "1");
  } catch {}
};

/**
 * "Your next leg": when they'd reach the next marker if they left now, and what
 * the way there is like, on a painted strip map. Distance and climb are in the
 * page itself; the clock, daylight and pace are worked out here, so they also
 * work offline. A tap on a plate also saves the next few posts for later.
 */
export default function NextLegCard({
  markerId, name, lat, lng, legs, walks, preview = false,
}: {
  markerId: string;
  name: string;
  lat: number;
  lng: number;
  legs: NextLegs;
  walks: Partial<Record<Heading, Walk>>;
  preview?: boolean;
}) {
  const now = useSyncExternalStore(everyHalfMinute, tick, () => 0);
  const memory = useSyncExternalStore(subscribeWalk, readWalk, emptyWalk);
  const weather = useWeather(lat, lng);
  const [ground, setGround] = useState<Ground | null | undefined>(undefined);

  // A real tap teaches pace and direction. Opening the page from a link doesn't.
  useEffect(() => {
    if (preview) return;
    const source = new URLSearchParams(window.location.search).get("source");
    if (source !== "nfc" && source !== "qr") return;
    const before = readWalk();
    const after = afterTap(before, markerId, legs, Date.now());
    if (after !== before) writeWalk(after);
  }, [markerId, legs, preview]);

  const heading = pickHeading(legs, memory.heading) ?? "bath";
  const ahead = legs[heading]?.ahead;
  const next = ahead?.map((l) => `${l.id} ${l.shortCode}`).join();
  const [saved, setSaved] = useState(false);
  const fold = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    try {
      if (fold.current && localStorage.getItem(FOLD)) fold.current.open = false;
    } catch {}
  }, []);

  // They are out walking once they tap a plate: keep the next few posts, in case the signal goes.
  useEffect(() => {
    if (!next || !canSave()) return;
    const posts = next.split(",").map((s) => ({ id: s.split(" ")[0], shortCode: s.split(" ")[1] }));
    const source = new URLSearchParams(window.location.search).get("source");
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    const keep = !preview && (source === "nfc" || source === "qr") && !connection?.saveData;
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

  useEffect(() => {
    let live = true;
    patientFetch(groundUrl(markerId))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setGround(d?.ground ?? null))
      .catch(() => live && setGround(null));
    return () => {
      live = false;
    };
  }, [markerId]);

  const walk = walks[heading];
  if (!ahead || !walk) return null;

  const leg = ahead[0];
  const other: Heading = heading === "bath" ? "campden" : "bath";
  const minutes = leg.minutes * (memory.pace ?? 1);
  const arrive = now ? arrival(now, minutes) : null;
  const light = arrive && daylight(now, arrive, lat, lng);
  const wet = ground && now ? groundText(ground, now) : null;
  const season = now ? seasonFor(new Date(now), weather?.weatherCode) : null;

  return (
    <section aria-labelledby="next-leg" className="mx-4">
      <details
        ref={fold}
        open
        onToggle={(e) => rememberFold(e.currentTarget.open)}
        className="group/next rounded-md bg-surface-container-lowest shadow-ambient"
      >
        <summary className="block cursor-pointer list-none rounded-md p-5 focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="material-symbols-outlined text-primary">alt_route</span>
            <h3 id="next-leg" className="flex-1 font-headline text-lg font-bold">What&apos;s Next</h3>
            <span aria-hidden="true" className="material-symbols-outlined text-primary transition-transform group-open/next:rotate-180">expand_more</span>
          </span>
          <span className="mt-3 block font-headline text-xl font-bold leading-snug">{leg.name}</span>
          <span className="mt-1 block text-sm text-secondary">
            Towards {NAMES[heading]} · {miles(leg.km)}, about {duration(minutes)}, {climbText(leg)}
          </span>
        </summary>
        <div className="px-5 pb-5">
        {arrive && (
          <p className="text-sm leading-relaxed text-on-surface">
            Leave now and you&apos;ll be there by about <strong>{clock(arrive)}</strong>.{wet && ` The ground is ${wet.summary.toLowerCase()}.`}
          </p>
        )}
        {light && light.tone !== "fine" && (
          <p className={`mt-3 flex items-center gap-3 rounded-md px-4 py-3 text-sm font-bold leading-snug ${light.tone === "dark" ? "bg-[#1a2650] text-white" : "bg-[#ffd9a8] text-[#4a2400]"}`}>
            <span aria-hidden="true" className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
              {light.tone === "dark" ? "dark_mode" : "wb_twilight"}
            </span>
            <span>{light.text}{light.tone === "dark" && " You'll need a torch."}</span>
          </p>
        )}

        {legs[other] && (
          <button
            type="button"
            onClick={() => writeWalk({ ...memory, heading: other })}
            aria-label={`Turn round and walk towards ${NAMES[other]}`}
            className="mt-3 flex min-h-11 items-center gap-1.5 rounded-full bg-surface-container px-4 text-xs font-bold text-primary transition-colors hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-base">swap_horiz</span>
            Turn round
          </button>
        )}

        <LegStrip from={name} walk={walk} leg={leg} minutes={minutes} now={now} season={season} />

        <div className="mt-4">
          <FurtherOn legs={ahead.slice(1)} season={season} saved={saved} />
        </div>

        <details className="mt-2 text-xs leading-relaxed text-secondary">
        <summary className="w-fit cursor-pointer py-3 underline decoration-outline-variant underline-offset-4">About these times and pictures</summary>
        <p>
          All estimates, so use your own judgement. Times allow 20 minutes a mile, more for climbs, and no stops. Places close and
          taps get turned off, so check before you rely on one. The pictures show the kind of place, not the place itself. Heights:
          Mapzen Terrain Tiles. Woods, roads and villages: © OpenStreetMap contributors.{wet && ` ${wet.detail}.`} Ground: our reading of recent rain. This uses Environment Agency rainfall data from
          the real-time data API (Beta).
        </p>
        </details>
        </div>
      </details>
    </section>
  );
}
