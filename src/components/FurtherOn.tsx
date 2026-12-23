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
    <div className="px-4 pt-8">
      <h3 className="pb-3 font-headline text-xl font-bold leading-tight text-primary">Further on</h3>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="group grid min-h-24 grid-cols-[9rem_1fr_auto] items-center gap-x-3 rounded-md focus-visible:outline-2 focus-visible:outline-primary sm:grid-cols-[11rem_1fr_auto] sm:gap-x-6">
              {r.picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.picture} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover object-[50%_20%]" />
              ) : <span />}
              <span className="min-w-0 leading-snug">
                <span className="block font-bold text-on-surface group-hover:underline">{r.name}</span>
                <span className="mt-0.5 block text-sm text-on-surface-variant">{r.note}</span>
              </span>
              <span aria-hidden="true" className="material-symbols-outlined text-xl text-primary">chevron_right</span>
            </Link>
          </li>
        ))}
      </ul>
      {saved && legs.length > 0 && <p role="status" className="pt-3 text-sm leading-snug text-on-surface-variant">Your next posts are saved on this phone, so they open without signal.</p>}
    </div>
  );
}
