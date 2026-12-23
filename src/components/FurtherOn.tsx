"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import type { Leg } from "@/lib/nextLeg";
import { miles } from "@/lib/legTiming";
import { paintingView, smallPainting, type Season } from "@/lib/markerPainting";
import { noneTapped, subscribeTapped, tappedHere } from "@/lib/paintedMarkers";
import { wayMap } from "@/lib/way";

/** Where the road goes after the next post, then the map of all of it. Same columns as the strip map above. */
export default function FurtherOn({ legs, season, saved }: { legs: Leg[]; season: Season | null; saved: boolean }) {
  const tapped = useSyncExternalStore(subscribeTapped, tappedHere, noneTapped);
  const rows = [
    ...legs.map((l) => ({
      href: `/m/${l.shortCode}`,
      name: l.name,
      note: `${miles(l.km)} from here`,
      picture: paintingView(l.shortCode) ? smallPainting(l.shortCode, season && l.id in tapped ? season : "ink") : null,
    })),
    { href: "/collection", name: "Your painted map", note: "See what you've coloured in so far", picture: wayMap(season ?? "summer") },
  ];
  return (
    <details className="group rounded-md bg-surface-container-low [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-md px-5 py-3 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:outline-primary">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="material-symbols-outlined text-base">map</span>
          {legs.length > 0 ? "Further on, and your painted map" : "Your painted map"}
        </span>
        <span aria-hidden="true" className="material-symbols-outlined text-base transition-transform group-open:rotate-180">expand_more</span>
      </summary>
      <ul className="space-y-3 px-5 pb-5 pt-2">
        {rows.map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="group/row grid min-h-16 grid-cols-[6.5rem_1fr_auto] items-center gap-x-3 rounded-md focus-visible:outline-2 focus-visible:outline-primary ">
              {r.picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.picture} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-md object-cover object-[50%_20%]" />
              ) : <span />}
              <span className="min-w-0 leading-snug">
                <span className="block text-sm font-bold text-on-surface group-hover/row:underline">{r.name}</span>
                <span className="mt-0.5 block text-xs text-on-surface-variant">{r.note}</span>
              </span>
              <span aria-hidden="true" className="material-symbols-outlined text-xl text-primary">chevron_right</span>
            </Link>
          </li>
        ))}
      </ul>
      {saved && legs.length > 0 && <p role="status" className="px-5 pb-5 text-xs leading-snug text-on-surface-variant">Your next posts are saved on this phone, so they open without signal.</p>}
    </details>
  );
}
