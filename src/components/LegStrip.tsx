"use client";

import { useState, useSyncExternalStore } from "react";
import type { Leg } from "@/lib/nextLeg";
import type { Walk } from "@/lib/legWalk";
import { arrival, clock, duration } from "@/lib/legTiming";
import { paintingFiles, paintingView, type Season } from "@/lib/markerPainting";
import { noneTapped, subscribeTapped, tappedHere } from "@/lib/paintedMarkers";
import { SERVICES, stripTile, type TileKind } from "@/lib/way";

/** One tile of the road, which joins the one above and below it. */
function Tile({ kind, season }: { kind: TileKind; season: Season | null }) {
  return (
    <span aria-hidden="true" className="relative block h-full min-h-[7.1rem] sm:min-h-[9.4rem]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={stripTile(kind, "ink")} alt="" loading="lazy" className="absolute inset-0 h-full w-full" />
      {season && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stripTile(kind, season)} alt="" loading="lazy" className="paint-in absolute inset-0 h-full w-full" />
      )}
    </span>
  );
}

const row = "grid grid-cols-[8.25rem_1fr] gap-x-3 sm:grid-cols-[11rem_1fr] sm:gap-x-6";
const words = "min-w-0 self-center py-2";

/**
 * The walk to the next post as an old strip map: the road runs down the page,
 * and each thing they'll pass stands beside it with the time they'd get there.
 */
export default function LegStrip({ from, walk, leg, minutes, now, season }: {
  from: string;
  walk: Walk;
  leg: Leg;
  minutes: number;
  /** 0 until the page runs in a browser */
  now: number;
  season: Season | null;
}) {
  const tapped = useSyncExternalStore(subscribeTapped, tappedHere, noneTapped);
  const when = (share: number) => (now ? clock(arrival(now, minutes * share)) : `${duration(minutes * share)} on`);
  const bare = walk.stops.length > 0 && !walk.there.length && !walk.stops.some((s) => s.kind in SERVICES);
  const known = leg.id in tapped;
  const [missing, setMissing] = useState<string | null>(null); // the post whose picture didn't load
  const files = paintingView(leg.shortCode) ? paintingFiles(leg.shortCode, season ?? "summer") : null;

  return (
    <div>
      <ol className="mt-4">
        <li className={row}>
          <Tile kind="here" season={season} />
          <div className={words}>
            <p className="text-sm font-bold text-primary">You are here</p>
            <p className="text-sm font-bold leading-snug text-on-surface">{from}</p>
            {bare && <p className="mt-1 text-sm leading-snug text-on-surface-variant">No taps, toilets, pubs or cafés that we know of on this stretch.</p>}
          </div>
        </li>
        {walk.stops.map((s) => (
          <li key={`${s.kind}${s.km}`} className={row}>
            <Tile kind={s.kind} season={season} />
            <div className={words}>
              <p className="text-sm font-bold tabular-nums text-primary">{when(s.share)}</p>
              <p className="text-sm font-bold leading-snug text-on-surface">{s.name}</p>
              {s.note && <p className="mt-0.5 text-xs leading-snug text-on-surface-variant">{s.note}</p>}
            </div>
          </li>
        ))}
        {!walk.stops.length && (
          <li className={row}>
            <Tile kind="path" season={season} />
            <p className={`${words} text-sm leading-snug text-on-surface-variant`}>Open path. Nowhere to stop that we know of until you get there.</p>
          </li>
        )}
        <li className={row}>
          <Tile kind="there" season={season} />
          <div className={words}>
            <p className="text-sm font-bold tabular-nums text-primary">{when(1)}</p>
            <p className="text-sm font-bold leading-snug text-on-surface">{leg.name}</p>
            {walk.there.length > 0 && <p className="mt-0.5 text-xs leading-snug text-on-surface-variant">{walk.there.map((k) => SERVICES[k]).join(", ").replace(/, ([^,]+)$/, " and $1").replace(/^./, (c) => c.toUpperCase())} close by</p>}
          </div>
        </li>
      </ol>

      {files && missing !== leg.id && (
        <figure className="mt-4">
          <span className="relative block aspect-[3/2] overflow-hidden rounded-md bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={known && season ? files.colour : files.ink} alt={`Painting of the view at ${leg.name}`} width={1200} height={800} loading="lazy" onError={() => setMissing(leg.id)} className="absolute inset-0 h-full w-full scale-[1.08] text-transparent" />
            {!known && season && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={files.colour} alt="" loading="lazy" className="colour-hint paint-in absolute inset-0 h-full w-full scale-[1.08]" />
            )}
          </span>
          <figcaption className="pt-3 text-sm leading-snug text-on-surface">
            {known ? "You've already brought this one to colour." : <><strong className="text-primary">Tap the post when you get there</strong> and the whole picture fills with colour.</>}
          </figcaption>
        </figure>
      )}
    </div>
  );
}
