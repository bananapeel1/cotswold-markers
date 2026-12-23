"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import type { Heading, NextLegs } from "@/lib/nextLeg";
import { arrival, daylight, duration, miles } from "@/lib/legTiming";
import type { Service } from "@/lib/legWalk";
import { SERVICES } from "@/lib/way";
import { useWalk } from "@/hooks/useWalk";
import { writeWalk } from "@/lib/walkMemory";

const NAMES: Record<Heading, string> = { bath: "Bath", campden: "Chipping Campden" };
const ICONS: Record<Service, string> = { toilets: "wc", water: "water_drop", cafe: "local_cafe", pub: "sports_bar", shop: "shopping_bag" };

const minute = () => Math.floor(Date.now() / 60_000) * 60_000;
const everyMinute = (cb: () => void) => {
  const t = setInterval(cb, 60_000);
  return () => clearInterval(t);
};

// Folded away on one marker page, it stays folded on the next
const FOLD = "tt-next-folded";
const rememberFold = (open: boolean) => {
  try {
    if (open) localStorage.removeItem(FOLD);
    else localStorage.setItem(FOLD, "1");
  } catch {}
};

/** The next few posts: how far, how long, what's there, and a story to walk towards. */
export default function NextStops({
  markerId, name, lat, lng, legs, services, stories, preview = false,
}: {
  markerId: string;
  name: string;
  lat: number;
  lng: number;
  legs: NextLegs;
  /** By marker id */
  services: Record<string, Service[]>;
  stories: Record<string, string>;
  preview?: boolean;
}) {
  const now = useSyncExternalStore(everyMinute, minute, () => 0);
  const { memory, heading, saved } = useWalk(markerId, legs, preview);
  const fold = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    try {
      if (fold.current && localStorage.getItem(FOLD)) fold.current.open = false;
    } catch {}
  }, []);
  const ahead = legs[heading]?.ahead;
  if (!ahead) return null;

  const other: Heading = heading === "bath" ? "campden" : "bath";
  const time = (minutes: number) => minutes * (memory.pace ?? 1);
  const light = now ? daylight(now, arrival(now, time(ahead[0].minutes)), lat, lng) : null;

  return (
    <section aria-labelledby="next-stops" className="mx-4">
      <details ref={fold} open onToggle={(e) => rememberFold(e.currentTarget.open)} className="group/next rounded-md bg-surface-container-low">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md p-5 focus-visible:outline-2 focus-visible:outline-primary group-open/next:pb-1 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="material-symbols-outlined text-primary">alt_route</span>
        <h3 id="next-stops" className="flex-1 font-headline text-lg font-bold">What&apos;s Next</h3>
        <span aria-hidden="true" className="material-symbols-outlined text-primary transition-transform group-open/next:rotate-180">expand_more</span>
      </summary>
      <div className="px-5 pb-5">
      <p className="text-sm text-secondary">
        Towards {NAMES[heading]}
        {legs[other] && (
          <>
            {" · "}
            <button
              type="button"
              onClick={() => writeWalk({ ...memory, heading: other })}
              className="relative font-bold text-primary underline decoration-primary/40 underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Going the other way?
            </button>
          </>
        )}
      </p>

      {light && light.tone !== "fine" && (
        <p className="mt-3 flex items-center gap-2 rounded-md bg-surface-container-highest px-4 py-3 text-sm font-bold leading-snug">
          <span aria-hidden="true" className="material-symbols-outlined">{light.tone === "dark" ? "dark_mode" : "wb_twilight"}</span>
          {light.text}{light.tone === "dark" && " You'll need a torch."}
        </p>
      )}

      <ol className="mt-5">
        <li className="relative pb-6 pl-8">
          <span aria-hidden="true" className="absolute bottom-0 left-[7px] top-3 w-0.5 bg-outline-variant/40" />
          <span aria-hidden="true" className="absolute left-0 top-1 h-4 w-4 rounded-full bg-primary ring-4 ring-primary/20" />
          <p className="text-base font-bold leading-snug text-primary">{name}</p>
          <p className="text-sm text-secondary">You are here</p>
        </li>
        {ahead.map((stop, i) => (
          <li key={stop.id} className={`relative pl-8 ${i < ahead.length - 1 ? "pb-6" : ""}`}>
            {i < ahead.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[7px] top-3 w-0.5 bg-outline-variant/40" />}
            <span aria-hidden="true" className="absolute left-0.5 top-1.5 h-3 w-3 rounded-full bg-secondary ring-4 ring-surface-container-low" />
            <Link prefetch={false} href={`/m/${stop.shortCode}`} className="group/stop block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              <span className="flex items-start justify-between gap-3">
                <span className="text-base font-bold leading-snug group-hover/stop:underline">{stop.name}</span>
                <span className="flex shrink-0 gap-1.5 pt-0.5 text-primary">
                  {services[stop.id]?.map((s) => (
                    <span key={s} role="img" aria-label={SERVICES[s]} title={SERVICES[s]} className="material-symbols-outlined text-xl">{ICONS[s]}</span>
                  ))}
                </span>
              </span>
              <span className="block text-sm text-secondary">{miles(stop.km)} · about {duration(time(stop.minutes))}</span>
              {i === 0 && stories[stop.id] && <span className="mt-1 block text-sm text-on-surface">The story there: {stories[stop.id]}</span>}
            </Link>
          </li>
        ))}
      </ol>
      {saved && <p role="status" className="mt-5 text-xs leading-snug text-secondary">These posts are saved on this phone, so they open without signal.</p>}
      </div>
      </details>
    </section>
  );
}
