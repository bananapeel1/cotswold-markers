"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Heading, Leg, NextLegs } from "@/lib/nextLeg";
import {
  afterTap, arrival, climbText, clock, daylight, duration, groundText, miles, signalText, type Ground,
} from "@/lib/legTiming";
import LegWalk from "@/components/LegWalk";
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

  const what = codes.length === 1 ? "next marker" : `next ${codes.length} markers`;
  const names = markers.map((m) => m.name).join(", ");
  return (
    <div>
      {state !== "saved" && (
        <button type="button" onClick={save} disabled={state === "saving"} className={quiet}>
          <span aria-hidden="true" className="material-symbols-outlined text-xl">download</span>
          {state === "saving" ? "Saving…" : `Save the ${what} for offline`}
        </button>
      )}
      <div role="status">
        {state === "saved" && (
          <p className="flex items-start gap-2 text-sm leading-snug text-primary">
            <span aria-hidden="true" className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
            <span><strong>Saved to this phone.</strong> {names} will open without signal, apart from the map.</span>
          </p>
        )}
        {state === "failed" && <p className="mt-2 text-sm text-error">That didn&apos;t save. Try again where the signal is better.</p>}
      </div>
    </div>
  );
}

/**
 * "Your next leg": when they'd reach the next marker if they left now, and what
 * the way there is like, on a painting they can walk through. Distance, climb
 * and signal are in the page itself; the clock, daylight and pace are worked
 * out here, so they also work offline.
 */
export default function NextLegCard({
  markerId, lat, lng, legs, walks, networks, preview = false,
}: {
  markerId: string;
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

  const heading: Heading = memory.heading && legs[memory.heading] ? memory.heading : legs.bath ? "bath" : "campden";
  const ahead = legs[heading]?.ahead;
  const walk = walks[heading];
  if (!ahead || !walk) return null;

  const leg = ahead[0];
  const other: Heading = heading === "bath" ? "campden" : "bath";
  const minutes = leg.minutes * (memory.pace ?? 1);
  const arrive = now ? arrival(now, minutes) : null;
  const light = arrive && daylight(now, arrive, lat, lng);
  const wet = ground && now ? groundText(ground, now) : null;
  const network = memory.network ? networks.indexOf(memory.network) : -1;

  const weak = network >= 0 ? leg.weakKm[network] >= 0.2 : leg.weakKm.some((km) => km >= 0.2);

  return (
    <section aria-labelledby="next-leg" className="pt-4">
      <div className="px-5 pb-1">
        <h3 id="next-leg" className="font-headline text-[1.75rem] font-extrabold leading-[1.12] tracking-[-0.02em] text-primary text-balance">
          {leg.name}{arrive ? ` by about ${clock(arrive)}` : `, about ${duration(minutes)} away`}
        </h3>
        <p className="mt-2 text-base leading-relaxed text-on-surface-variant text-pretty">
          {miles(leg.km)} towards {NAMES[heading]}{arrive && ", if you leave now"}. About {duration(minutes)} of walking{memory.pace ? " at your own pace" : ""}, {climbText(leg)}.
          {wet && ` The ground is ${wet.summary.toLowerCase()}.`}
        </p>
        {light && light.tone !== "fine" && (
          <p className={`mt-3 flex items-center gap-3 rounded-md px-4 py-3 text-base font-bold leading-snug ${light.tone === "dark" ? "bg-[#1a2650] text-white" : "bg-[#ffd9a8] text-[#4a2400]"}`}>
            <span aria-hidden="true" className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
              {light.tone === "dark" ? "dark_mode" : "wb_twilight"}
            </span>
            <span>{light.text}{light.tone === "dark" && " You'll need a torch."}</span>
          </p>
        )}
      </div>

      <LegWalk
        key={heading}
        walk={walk}
        leg={leg}
        heading={heading}
        minutes={minutes}
        now={now}
        season={seasonFor(new Date(now), weather?.weatherCode)}
        lat={lat}
        lng={lng}
      />

      <div className="space-y-3 px-5 pt-5">
        {weak && (
          <p className="text-sm leading-snug text-on-surface-variant">
            <strong>Phone signal.</strong> {signalText(leg.weakKm, networks, memory.network)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <SaveButton markers={ahead} />
          {legs[other] && (
            <button type="button" onClick={() => writeWalk({ ...memory, heading: other })} className={quiet}>
              <span aria-hidden="true" className="material-symbols-outlined text-xl">swap_horiz</span>
              Walk to {NAMES[other]} instead
            </button>
          )}
        </div>
      </div>

      <details className="px-5 pt-3 text-sm leading-relaxed text-secondary">
        <summary className="w-fit cursor-pointer py-2 underline decoration-outline-variant underline-offset-4">Your network, and how we work this out</summary>
        <fieldset className="pb-3 pt-1">
          <legend className="pb-2">{signalText(leg.weakKm, networks, memory.network)}</legend>
          <div className="flex gap-1 rounded-full bg-surface-container p-1">
            {networks.map((name, k) => (
              <label
                key={name}
                className="flex min-h-11 flex-auto cursor-pointer items-center justify-center rounded-full px-2 text-sm font-bold text-on-surface-variant transition-colors duration-200 has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-primary"
              >
                <input type="radio" name="next-leg-network" className="sr-only" checked={k === network} onChange={() => writeWalk({ ...memory, network: name })} />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <p>
          Everything here is an estimate, so use your own judgement. Times allow 20 minutes a mile, and more for climbs, without stops.
          In the painting the hills, woods and villages are where they really are, drawn taller than life; the rest is imagined.
          Heights come from Mapzen Terrain Tiles. Woods, roads and villages are © OpenStreetMap contributors. Signal is Ofcom&apos;s
          outdoor prediction from October 2026.{wet && ` ${wet.detail}.`} &ldquo;Damp&rdquo; and &ldquo;wet&rdquo; are our reading of recent rain
          nearby: this uses Environment Agency rainfall data from the real-time data API (Beta).
        </p>
      </details>
    </section>
  );
}
