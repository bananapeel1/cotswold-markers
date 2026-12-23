"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { PRETEND, usePaintedTaps, type Pretend } from "@/hooks/usePaintedTaps";
import { seasonFor, smallPainting } from "@/lib/markerPainting";
import { wayMap } from "@/lib/way";

export interface CollectionMarker {
  id: string;
  code: string;
  name: string;
  segment: string;
  /** Per cent across and down the painted map */
  x: number;
  y: number;
}

// The map's own size, for the mask that lets the colour through
const W = 1080;
const H = 1710;

const HOUR = 3_600_000;
const thisHour = () => Math.floor(Date.now() / HOUR) * HOUR;
const never = () => () => {};

function PaintedMap({ markers, has, paint }: { markers: CollectionMarker[]; has: (id: string) => boolean; paint: ReturnType<typeof seasonFor> | null }) {
  const at = (m: CollectionMarker) => [(m.x / 100) * W, (m.y / 100) * H] as const;
  const done = markers.filter((m) => has(m.id));
  // Two posts in a row mean the path between them was walked too
  const walked = markers.slice(1).flatMap((m, i) => (has(m.id) && has(markers[i].id) ? [[at(markers[i]), at(m)] as const] : []));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Painted map of the Cotswold Way from Chipping Campden to Bath. ${done.length} of ${markers.length} posts are in colour.`}>
      <defs>
        <filter id="wet-edge" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="3" seed="4" result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="70" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
        <mask id="coloured" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
          {done.length === markers.length ? (
            <rect width={W} height={H} fill="#fff" />
          ) : (
            <g filter="url(#wet-edge)" fill="#fff" stroke="#fff" strokeLinecap="round">
              {/* The filter covers the whole sheet, however little is coloured */}
              <rect width={W} height={H} fill="#000" stroke="none" />
              {walked.map(([a, b]) => <line key={`${a}${b}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth="250" />)}
              {done.map((m) => <circle key={m.id} cx={at(m)[0]} cy={at(m)[1]} r="108" stroke="none" />)}
            </g>
          )}
        </mask>
      </defs>
      <image href={wayMap("ink")} width={W} height={H} />
      {paint && done.length > 0 && <image href={wayMap(paint)} width={W} height={H} mask="url(#coloured)" />}
      {markers.map((m) => (
        <circle key={m.id} cx={at(m)[0]} cy={at(m)[1]} r={has(m.id) ? 9 : 6} fill={has(m.id) ? "#154212" : "#fcf9f2"} stroke={has(m.id) ? "#fcf9f2" : "#1c1c18"} strokeWidth="3" />
      ))}
    </svg>
  );
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric" });

/**
 * Every post on the Cotswold Way as a painting, in ink until its plate is
 * tapped. Each keeps the season it was tapped in.
 */
/** The host refuses pictures asked for in a burst: ask again a little later. */
function tryAgain({ currentTarget: img }: { currentTarget: HTMLImageElement }) {
  const n = Number(img.dataset.tries ?? 0);
  if (n > 3) return;
  img.dataset.tries = String(n + 1);
  const { src } = img;
  setTimeout(() => {
    if (img.src === src) img.src = src;
  }, 1000 * (n + 1));
}

export default function CollectionView({ markers, canPretend = false }: { markers: CollectionMarker[]; canPretend?: boolean }) {
  const now = useSyncExternalStore(never, thisHour, () => 0);
  const [pretend, setPretend] = useState<Pretend>("");

  const taps = usePaintedTaps(markers, pretend);
  const has = (id: string) => taps.has(id);
  const count = markers.filter((m) => has(m.id)).length;
  const season = now ? seasonFor(new Date(now)) : null;

  const segments = useMemo(() => {
    const groups = new Map<string, CollectionMarker[]>();
    for (const m of markers) groups.set(m.segment, [...(groups.get(m.segment) ?? []), m]);
    return [...groups];
  }, [markers]);

  return (
    <main className="mx-auto w-full max-w-2xl overflow-hidden pb-24 pt-20">
      <div className="px-5 pt-4">
        <h1 className="font-headline text-[2rem] font-extrabold leading-[1.1] tracking-[-0.02em] text-primary text-balance">Your painted Way</h1>
        <p role="status" className="mt-2 text-base leading-relaxed text-on-surface-variant text-pretty">
          {count === 0
            ? `All ${markers.length} posts are waiting in ink. Tap the plate on a post and its colour is yours to keep.`
            : count === markers.length
              ? `All ${count} posts in colour. You've painted the whole Cotswold Way.`
              : `${count} of ${markers.length} posts in colour. Tap two in a row and the path between them fills in too.`}
        </p>
        {count === 0 && now > 0 && (
          <Link href="/trail" className="mt-3 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Find a post on the map
          </Link>
        )}
        {count > 0 && (
          <Link href="/collection/print" className={count === markers.length
            ? "mt-4 inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            : "mt-1 inline-flex min-h-11 items-center text-sm font-bold text-primary underline decoration-outline-variant underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary"}>
            {count === markers.length ? "Print your finished map" : "Finish it and it's yours to print"}
          </Link>
        )}
        {canPretend && (
          <label className="mt-4 flex flex-wrap items-center gap-2 rounded-md border border-dashed border-outline-variant p-3 text-sm text-secondary">
            Only on test sites: show
            <select className="min-h-11 rounded-md bg-surface-container px-2 text-on-surface" value={pretend} onChange={(e) => setPretend(e.target.value as Pretend)}>
              {Object.entries(PRETEND).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="mt-3">
        <PaintedMap markers={markers} has={has} paint={season} />
      </div>
      <p className="px-5 text-sm leading-snug text-secondary">
        Hills and path from real heights, drawn taller than life. Landmarks aren&apos;t to scale, and the fields and trees are imagined. Heights come from Mapzen Terrain Tiles.
      </p>

      {segments.map(([segment, list]) => (
        <section key={segment} className="px-5 pt-10">
          <div className="flex items-baseline justify-between gap-4 pb-3">
            <h2 className="font-headline text-xl font-extrabold leading-tight tracking-[-0.01em] text-primary">{segment}</h2>
            <p className="shrink-0 text-sm tabular-nums text-secondary">{list.filter((m) => has(m.id)).length} of {list.length}</p>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
            {list.map((m) => {
              const tap = taps.get(m.id);
              const paint = tap && season ? (tap.at ? seasonFor(new Date(tap.at), tap.code) : season) : "ink";
              return (
                <li key={m.id}>
                  <Link href={`/m/${m.code}`} className="group block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={smallPainting(m.code, paint)} alt="" width={480} height={320} loading="lazy" onError={tryAgain} className="aspect-[3/2] w-full transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none" />
                    <span className="mt-1 block text-sm font-bold leading-snug text-on-surface">{m.name}</span>
                    <span className="block text-sm leading-snug text-secondary">{tap ? (tap.at ? day(tap.at) : "In colour") : "In ink"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
