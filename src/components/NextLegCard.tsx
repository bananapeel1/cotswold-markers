"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { pickHeading, type Heading, type Leg, type NextLegs } from "@/lib/nextLeg";
import {
  afterTap, arrival, climbText, clock, daylight, duration, groundText, miles, signalText, type Ground,
} from "@/lib/legTiming";
import LegStrip from "@/components/LegStrip";
import type { Walk } from "@/lib/legWalk";
import { seasonFor } from "@/lib/markerPainting";
import { useWeather } from "@/hooks/useWeather";
import { emptyWalk, readWalk, subscribeWalk, writeWalk } from "@/lib/walkMemory";
import { areSaved, canSave, groundUrl, saveMarkers } from "@/lib/saveMarkers";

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

const quiet =
  "flex min-h-11 items-center justify-center gap-2 rounded-full border border-outline-variant px-4 py-2 text-sm font-bold text-primary transition-colors hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-70";

function SaveButton({ markers }: { markers: Leg[] }) {
  const codes = markers.map((m) => m.shortCode);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const key = codes.join();

  useEffect(() => {
    let live = true;
    areSaved(key.split(","))
      .then((yes) => live && setState(yes ? "saved" : "idle"))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key]);

  const save = async () => {
    if (!canSave()) return setState("failed");
    setState("saving");
    try {
      await saveMarkers(markers);
      setState("saved");
    } catch {
      setState("failed");
    }
  };

  const names = markers.map((m) => m.name).join(", ");
  return (
    <div>
      {state !== "saved" && (
        <button type="button" onClick={save} disabled={state === "saving"} className={quiet}>
          <span aria-hidden="true" className="material-symbols-outlined text-xl">download</span>
          {state === "saving" ? "Saving…" : "Save for offline"}
        </button>
      )}
      <div role="status">
        {state === "saved" && (
          <p className="flex items-start gap-2 text-sm leading-snug text-primary">
            <span aria-hidden="true" className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
            <span><strong>Saved to this phone.</strong> {names} will open without signal.</span>
          </p>
        )}
        {state === "failed" && <p className="mt-2 text-sm text-error">That didn&apos;t save. Try again where the signal is better.</p>}
      </div>
    </div>
  );
}

/**
 * "Your next leg": when they'd reach the next marker if they left now, and what
 * the way there is like, on a painted strip map. Distance, climb
 * and signal are in the page itself; the clock, daylight and pace are worked
 * out here, so they also work offline.
 */
export default function NextLegCard({
  markerId, name, lat, lng, legs, walks, networks, preview = false,
}: {
  markerId: string;
  name: string;
  lat: number;
  lng: number;
  legs: NextLegs;
  walks: Partial<Record<Heading, Walk>>;
  networks: string[];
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

  useEffect(() => {
    let live = true;
    fetch(groundUrl(markerId))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setGround(d?.ground ?? null))
      .catch(() => live && setGround(null));
    return () => {
      live = false;
    };
  }, [markerId]);

  const heading = pickHeading(legs, memory.heading) ?? "bath";
  const ahead = legs[heading]?.ahead;
  const walk = walks[heading];
  if (!ahead || !walk) return null;

  const leg = ahead[0];
  const other: Heading = heading === "bath" ? "campden" : "bath";
  const minutes = leg.minutes * (memory.pace ?? 1);
  const arrive = now ? arrival(now, minutes) : null;
  const light = arrive && daylight(now, arrive, lat, lng);
  const wet = ground && now ? groundText(ground, now) : null;
  const network = memory.network && networks.includes(memory.network) ? memory.network : "";
  const after = ahead[1];

  return (
    <section aria-labelledby="next-leg" className="pt-4">
      <div className="px-4 pb-4">
        <p className="mb-1 flex items-center gap-2">
          <span aria-hidden="true" className="material-symbols-outlined text-sm text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>flag</span>
          <span className="font-label text-xs font-bold uppercase tracking-widest text-secondary">Next stop, towards {NAMES[heading]}</span>
        </p>
        <h2 id="next-leg" className="scroll-mt-32 font-headline text-4xl font-extrabold leading-none tracking-tight text-primary text-balance">{leg.name}</h2>
        <p className="mt-2 font-headline text-lg font-bold leading-snug text-secondary">
          {miles(leg.km)}, about {duration(minutes)}, {climbText(leg)}
        </p>
        {arrive && (
          <p className="mt-3 text-base leading-relaxed text-on-surface">
            Leave now and you&apos;ll be there by about <strong>{clock(arrive)}</strong>.{wet && ` The ground is ${wet.summary.toLowerCase()}.`}
          </p>
        )}
        {light && light.tone !== "fine" && (
          <p className={`mt-3 flex items-center gap-3 rounded-md px-4 py-3 text-base font-bold leading-snug ${light.tone === "dark" ? "bg-[#1a2650] text-white" : "bg-[#ffd9a8] text-[#4a2400]"}`}>
            <span aria-hidden="true" className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
              {light.tone === "dark" ? "dark_mode" : "wb_twilight"}
            </span>
            <span>{light.text}{light.tone === "dark" && " You'll need a torch."}</span>
          </p>
        )}
      </div>

      <LegStrip from={name} walk={walk} leg={leg} minutes={minutes} now={now} season={now ? seasonFor(new Date(now), weather?.weatherCode) : null} />

      <div className="space-y-4 px-4 pt-4">
        <label className="flex min-h-11 items-center gap-2 text-sm text-on-surface-variant">
          <span aria-hidden="true" className="material-symbols-outlined text-xl text-primary">signal_cellular_alt</span>
          Signal
          <select
            value={network}
            onChange={(e) => writeWalk({ ...memory, network: e.target.value || undefined })}
            className="min-h-11 rounded-full bg-surface-container px-3 font-bold text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
          >
            <option value="">All networks</option>
            {networks.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <strong className="text-on-surface">{signalText(leg.weakKm, networks, network)}</strong>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <SaveButton markers={ahead} />
          {legs[other] && (
            <button type="button" onClick={() => writeWalk({ ...memory, heading: other })} className={quiet}>
              <span aria-hidden="true" className="material-symbols-outlined text-xl">swap_horiz</span>
              Go towards {NAMES[other]}
            </button>
          )}
        </div>
        <p className="text-sm leading-relaxed text-on-surface-variant">
          {after && <>After that: <Link href={`/m/${after.shortCode}`} className="font-bold text-primary underline decoration-outline-variant underline-offset-4">{after.name}</Link>, {miles(after.km)} from here. </>}
          <Link href="/trail" className="whitespace-nowrap font-bold text-primary underline decoration-outline-variant underline-offset-4">See the whole trail</Link>
        </p>
      </div>

      <details className="px-4 pt-2 text-sm leading-relaxed text-secondary">
        <summary className="w-fit cursor-pointer py-3 underline decoration-outline-variant underline-offset-4">How we work this out</summary>
        <p>
          All estimates, so use your own judgement. Times allow 20 minutes a mile, more for climbs, and no stops. Places close and
          taps get turned off, so check before you rely on one. The pictures show the kind of place, not the place itself. Heights:
          Mapzen Terrain Tiles. Woods, roads and villages: © OpenStreetMap contributors. Signal: Ofcom&apos;s outdoor prediction,
          October 2026.{wet && ` ${wet.detail}.`} Ground: our reading of recent rain. This uses Environment Agency rainfall data from
          the real-time data API (Beta).
        </p>
      </details>
    </section>
  );
}
