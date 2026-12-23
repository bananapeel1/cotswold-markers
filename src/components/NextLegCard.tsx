"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { Heading, Leg, NextLegs } from "@/lib/nextLeg";
import {
  afterTap, arrival, climbText, clock, daylight, duration, groundText, miles, signalText, type Ground,
} from "@/lib/legTiming";
import LegScene from "@/components/LegScene";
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

function Fact({ term, value, detail }: { term: string; value: string; detail?: string }) {
  return (
    <div className="px-5 py-4">
      <dt className="sr-only">{term}</dt>
      <dd>
        <span className="block font-headline text-xl font-extrabold leading-tight tracking-tight text-primary tabular-nums">{value}</span>
        {detail && <span className="mt-0.5 block text-sm leading-snug text-secondary">{detail}</span>}
      </dd>
    </div>
  );
}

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
    <div className="px-5 pt-5">
      {state !== "saved" && (
        <button
          type="button"
          onClick={save}
          disabled={state === "saving"}
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 font-headline text-base font-bold text-on-primary transition-[transform,background-color] duration-200 hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98] disabled:opacity-70"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-xl">download</span>
          {state === "saving" ? "Saving…" : `Save the ${what}`}
        </button>
      )}
      {state !== "saved" && state !== "failed" && (
        <p className="mt-2 text-center text-sm leading-snug text-secondary text-balance">{names}. They&apos;ll open without signal.</p>
      )}
      <div role="status">
        {state === "saved" && (
          <p className="flex items-start gap-3 rounded-md bg-primary-fixed px-4 py-3 text-sm leading-snug text-on-primary-fixed">
            <span aria-hidden="true" className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
            <span><strong>Saved to this phone.</strong> {names} will open without signal, apart from the map.</span>
          </p>
        )}
        {state === "failed" && <p className="mt-2 text-center text-sm text-error">That didn&apos;t save. Try again where the signal is better.</p>}
      </div>
    </div>
  );
}

/**
 * "Your next leg": when they'd reach the next marker if they left now, and what
 * the way there is like. Distance, climb and signal are in the page itself; the
 * clock, daylight and pace are worked out here, so they also work offline.
 */
export default function NextLegCard({
  markerId, lat, lng, legs, networks, preview = false,
}: {
  markerId: string;
  lat: number;
  lng: number;
  legs: NextLegs;
  networks: string[];
  preview?: boolean;
}) {
  const now = useSyncExternalStore(everyHalfMinute, tick, () => 0);
  const memory = useSyncExternalStore(subscribeWalk, readWalk, emptyWalk);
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
  if (!ahead) return null;

  const leg = ahead[0];
  const other: Heading = heading === "bath" ? "campden" : "bath";
  const minutes = leg.minutes * (memory.pace ?? 1);
  const arrive = now ? arrival(now, minutes) : null;
  const light = arrive && daylight(now, arrive, lat, lng);
  const wet = ground && now ? groundText(ground, now) : null;
  const climb = climbText(leg);
  const network = memory.network ? networks.indexOf(memory.network) : -1;

  return (
    <section aria-labelledby="next-leg" className="mx-4 overflow-hidden rounded-[1.75rem] bg-surface-container-lowest shadow-ambient">
      <LegScene leg={leg} beyond={ahead[1]} now={now} minutes={minutes} lat={lat} lng={lng} network={network}>
        <h3 id="next-leg" className="font-headline text-[1.75rem] font-extrabold leading-[1.12] tracking-[-0.02em] text-balance">
          <Link href={`/m/${leg.shortCode}`} className="rounded-sm focus-visible:outline-2 focus-visible:outline-current">{leg.name}</Link>
          {arrive ? ` by about ${clock(arrive)}` : `, about ${duration(minutes)} away`}
        </h3>
        <p className="mt-1.5 text-base font-medium">
          {miles(leg.km)} towards {NAMES[heading]}{arrive && ", if you leave now"}
        </p>
      </LegScene>

      {light && light.tone !== "fine" && (
        <p
          className={`flex items-center gap-3 px-5 py-3 text-base font-bold leading-snug ${
            light.tone === "dark" ? "bg-[#1a2650] text-white" : "bg-[#ffd9a8] text-[#4a2400]"
          }`}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
            {light.tone === "dark" ? "dark_mode" : "wb_twilight"}
          </span>
          <span>{light.text}{light.tone === "dark" && " You'll need a torch."}</span>
        </p>
      )}

      <dl className="grid grid-cols-2 border-b border-outline-variant/30 *:border-outline-variant/30 *:odd:border-r [&>*:nth-child(-n+2)]:border-b">
        <Fact term="Walking time" value={duration(minutes)} detail={memory.pace ? "at your own pace, without stops" : "of walking, without stops"} />
        <Fact term="Climb" value={climb.big} detail={climb.detail} />
        <Fact
          term="Daylight"
          value={!light ? "Daylight" : light.tone === "dark" ? "Dark" : duration(light.left)}
          detail={
            !light
              ? "Checking the sun…"
              : light.tone !== "dark"
                ? `of light left. Sunset ${clock(light.set)}`
                : now < light.rise.valueOf()
                  ? `Sunrise ${clock(light.rise)}`
                  : `Sunset ${clock(light.set)}`
          }
        />
        <Fact
          term="Ground"
          value={wet ? wet.summary : "Ground"}
          detail={wet ? wet.detail : ground === undefined ? "Checking rain gauges…" : "No recent rain reading"}
        />
      </dl>

      <fieldset className="border-b border-outline-variant/30 px-5 pb-4 pt-4">
        <legend className="float-left mb-3 w-full text-sm leading-snug text-on-surface" aria-live="polite">
          <strong className="font-headline text-base">Phone signal.</strong> {signalText(leg.weakKm, networks, memory.network)}
        </legend>
        <div className="clear-both flex gap-1 rounded-full bg-surface-container p-1">
          {networks.map((name, k) => (
            <label
              key={name}
              className="flex min-h-11 flex-auto cursor-pointer items-center px-2 justify-center rounded-full text-sm font-bold text-on-surface-variant transition-colors duration-200 has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-primary"
            >
              <input
                type="radio"
                name="next-leg-network"
                className="sr-only"
                checked={k === network}
                onChange={() => writeWalk({ ...memory, network: name })}
              />
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <SaveButton markers={ahead} />

      {legs[other] && (
        <button
          type="button"
          onClick={() => writeWalk({ ...memory, heading: other })}
          className="mx-auto mt-2 flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-xl">swap_horiz</span>
          Walking to {NAMES[other]}?
        </button>
      )}

      <details className="px-5 pb-4 pt-1 text-sm leading-relaxed text-secondary">
        <summary className="mx-auto w-fit cursor-pointer py-2 underline decoration-outline-variant underline-offset-4">How we work this out</summary>
        <p className="mt-1">
          Everything here is an estimate, so use your own judgement. Times allow 20 minutes a mile, and more for climbs.
          Heights come from Mapzen Terrain Tiles. Signal is Ofcom&apos;s outdoor prediction from October 2026. &ldquo;Damp&rdquo; and
          &ldquo;wet&rdquo; are our reading of recent rain nearby: this uses Environment Agency rainfall data from the real-time data API (Beta).
        </p>
      </details>
    </section>
  );
}
