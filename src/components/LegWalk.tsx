"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import Link from "next/link";
import type { Heading, Leg } from "@/lib/nextLeg";
import type { StopKind, Walk } from "@/lib/legWalk";
import { arrival, clock, duration, miles, paceAlong } from "@/lib/legTiming";
import { lightAt, type Season } from "@/lib/markerPainting";
import { POST, WALKER, WAY, crestAt, metresAt, tilesFor, wayTile, type Paint } from "@/lib/way";

const S = 0.5; // the tiles are painted at twice the size they show at
const H = WAY.tileH * S;
const PX = WAY.pxPerKm * S;
const WHOLE = WAY.tiles * WAY.tileW * S;
const FRAMES = 8;
const FEET = 193 / 200; // where the soles are in the walker's picture
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const ICONS: Record<StopKind, string> = {
  pub: "sports_bar", cafe: "local_cafe", water: "water_drop", toilets: "wc", shop: "storefront",
  historic: "castle", wood: "forest", road: "route", place: "location_city", top: "landscape",
};

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// The server has no layout to measure, and would only warn
const useDraw = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** One copy of the land, in ink or in colour. */
function Land({ tiles, paint, posts }: { tiles: number[]; paint: Paint; posts: Walk["posts"] }) {
  return (
    <>
      {tiles.map((i) => (
        // Each tile overlaps the next by a hair, so no gap shows between them
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={wayTile(i, paint)} alt="" loading="lazy" draggable={false} className="absolute top-0 max-w-none" style={{ left: i * WAY.tileW * S, width: WAY.tileW * S + 0.5, height: H }} />
      ))}
      {posts.map(({ km, y }) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={km} src={paint === "ink" ? POST.ink : POST.colour} alt="" loading="lazy" draggable={false} className="absolute max-w-none" style={{ left: km * PX - 21, top: y * S - 81, width: 45, height: 85 }} />
      ))}
    </>
  );
}

/**
 * The walk to the next marker as a painting you walk through. Swiping moves
 * the walker: colour behind, ink ahead. The list under it says the same in
 * words, with a time for each thing they'll pass.
 */
export default function LegWalk({
  walk, leg, heading, minutes, now, season, lat, lng,
}: {
  walk: Walk;
  leg: Leg;
  heading: Heading;
  minutes: number;
  /** 0 until the page runs in a browser */
  now: number;
  season: Season;
  lat: number;
  lng: number;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const walker = useRef<HTMLDivElement>(null);
  const tween = useRef(0);
  const touched = useRef(false);
  const [theirs, setTheirs] = useState(false);
  const [along, setAlong] = useState(0);

  const dir = heading === "bath" ? 1 : -1;
  const length = (walk.crest.length - 1) / 10;
  const tiles = useMemo(() => tilesFor(walk.from, walk.to), [walk]);
  const pace = useMemo(() => paceAlong(walk.crest.map(metresAt), length), [walk, length]);
  const minutesTo = (km: number) => minutes * pace(km / length);

  // Everything moves in one go, by hand: two pictures scrolled by the browser would drift apart
  const draw = useCallback(() => {
    if (!stage.current || !scroller.current || !walker.current) return;
    const { clientWidth: width, scrollLeft } = scroller.current;
    const travel = clamp(dir > 0 ? scrollLeft : length * PX - scrollLeft, 0, length * PX);
    const km = travel / PX;
    const x = walk.from * PX + dir * travel;
    const middle = clamp(x, width / 2, WHOLE - width / 2);
    const at = x - middle + width / 2;
    stage.current.style.setProperty("--land", `${width / 2 - middle}px`);
    stage.current.style.setProperty("--at", `${at}px`);
    stage.current.style.setProperty("--feet", `${crestAt(walk.crest, km) * S}px`);
    walker.current.style.backgroundPositionX = `${((Math.floor(travel / 8) % FRAMES) / (FRAMES - 1)) * 100}%`;
    setAlong(Math.round(km * 20) / 20);
  }, [walk, dir, length]);

  const walkTo = useCallback((km: number) => {
    const el = scroller.current;
    if (!el) return;
    cancelAnimationFrame(tween.current);
    const from = el.scrollLeft;
    const to = dir > 0 ? km * PX : (length - km) * PX;
    if (calm()) {
      el.scrollLeft = to;
      return;
    }
    const time = clamp(Math.abs(to - from) * 5, 400, 3500);
    let began = 0;
    const step = (t: number) => {
      began ||= t;
      const f = Math.min(1, (t - began) / time);
      el.scrollLeft = from + (to - from) * (f * f * (3 - 2 * f));
      if (f < 1) tween.current = requestAnimationFrame(step);
    };
    tween.current = requestAnimationFrame(step);
  }, [dir, length]);

  // Start at this post, whichever way they are heading
  useDraw(() => {
    const el = scroller.current!;
    el.scrollLeft = dir > 0 ? 0 : length * PX;
    draw();
    const resized = new ResizeObserver(draw);
    resized.observe(el);
    return () => {
      resized.disconnect();
      cancelAnimationFrame(tween.current);
    };
  }, [draw, dir, length]);

  // A few steps when it first comes into view, to show that it walks
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      if (!touched.current && !calm()) walkTo(Math.min(0.35, length / 3));
    }, { threshold: 0.8 });
    seen.observe(stage.current!);
    return () => seen.disconnect();
  }, [walkTo, length]);

  const takeOver = () => {
    touched.current = true;
    setTheirs(true);
    cancelAnimationFrame(tween.current);
  };
  // Fingers scroll by themselves; a mouse needs help to drag
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !(e.buttons & 1)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.scrollLeft -= e.movementX;
  };

  const light = now ? lightAt(new Date(now + minutesTo(along) * 60_000), lat, lng) : null;
  const near = walk.stops.reduce<Walk["stops"][number] | null>(
    (best, s) => (Math.abs(s.km - along) <= 0.15 && (!best || Math.abs(s.km - along) < Math.abs(best.km - along)) ? s : best), null
  );
  const there = along >= length - 0.05;
  const when = (km: number) => (now ? clock(arrival(now, minutesTo(km))) : duration(minutesTo(km)));

  // Side by side where a town has several
  const pins = walk.stops.reduce<number[]>((xs, s) => {
    const x = (walk.from + dir * s.km) * PX;
    const last = xs.at(-1);
    return [...xs, last === undefined || (x - last) * dir >= 31 ? x : last + 31 * dir];
  }, []);

  const start = {
    "--land": `calc(50cqw - ${walk.from * PX}px)`, "--at": "50cqw", "--feet": `${walk.crest[0] * S}px`,
  } as CSSProperties;
  const land = "absolute left-0 top-0 h-full [transform:translate3d(var(--land),0,0)]";
  const fade = dir > 0 ? "to right" : "to left";
  const edge = dir > 0 ? "var(--at)" : "(100cqw - var(--at))";
  const mask = `linear-gradient(${fade}, #000 calc(${edge} - 26px), transparent calc(${edge} + 30px))`;

  return (
    <div>
      <div className="@container">
        <div ref={stage} className="relative overflow-hidden select-none" style={{ ...start, height: H }}>
          <div aria-hidden="true" className="absolute inset-0 sm:[mask-image:linear-gradient(to_right,transparent,#000_5%,#000_95%,transparent)]">
            <div className={land}><Land tiles={tiles} paint="ink" posts={walk.posts} /></div>
            {now > 0 && (
              <div className="absolute inset-0" style={{ maskImage: mask, WebkitMaskImage: mask }}>
                <div className={land}><Land tiles={tiles} paint={season} posts={walk.posts} /></div>
              {light && light.gold > 0 && (
                <div
                  className="absolute inset-0 mix-blend-multiply transition-opacity duration-300 [mask-image:linear-gradient(transparent_3%,#000_16%,#000_86%,transparent_97%)]"
                  style={{ background: light.night > 0.5 ? "#4b5a92" : "#ffb877", opacity: light.night > 0.5 ? 0.9 * light.night : 0.55 * light.gold }}
                />
              )}
              </div>
            )}
            <div className={land}>
              {walk.posts.map(({ name, km, y }) => (
                <span key={km} className="absolute -translate-x-1/2 whitespace-nowrap rounded-sm bg-surface/90 px-1.5 py-0.5 text-xs font-bold leading-tight text-on-surface" style={{ left: km * PX, top: y * S + 12 }}>{name}</span>
              ))}
              {walk.stops.map((s, i) => (
                <span key={`${s.kind}${s.km}`} className={`absolute grid size-7 -translate-x-1/2 place-items-center rounded-full transition-colors duration-200 ${s === near ? "bg-primary text-on-primary" : "bg-surface/95 text-primary"}`} style={{ left: pins[i], top: crestAt(walk.crest, s.km) * S + 38 }}>
                  <span className="material-symbols-outlined text-base">{ICONS[s.kind]}</span>
                </span>
              ))}
            </div>
            <div
              ref={walker}
              className="absolute left-0 top-0 h-[84px] w-[63px]"
              style={{
                backgroundImage: `url(${WALKER})`, backgroundSize: `${FRAMES * 100}% 100%`,
                transform: `translate3d(calc(var(--at) - 50%), calc(var(--feet) - ${84 * FEET - 3}px), 0) scaleX(${dir})`,
              }}
            />
          </div>
          <div
            ref={scroller}
            role="group"
            tabIndex={0}
            aria-label={`Painting of the walk to ${leg.name}. Use the left and right arrow keys to walk it.`}
            onScroll={draw}
            onPointerDown={takeOver}
            onPointerMove={drag}
            onWheel={takeOver}
            onKeyDown={takeOver}
            className="no-scrollbar absolute inset-0 cursor-grab overflow-x-auto overflow-y-hidden overscroll-x-contain focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-primary active:cursor-grabbing"
          >
            <div className="h-full" style={{ width: `calc(100% + ${length * PX}px)` }} />
          </div>
        </div>
      </div>

      <p className="truncate px-5 text-center text-base leading-snug text-on-surface">
        {!theirs || !now ? (
          "Swipe the picture to walk it."
        ) : (
          <>
            <strong className="tabular-nums">{when(along)}</strong>, {there ? `at ${leg.name}` : near ? `${near.kind === "wood" ? "into the woods" : near.name}` : `${miles(length - along)} to go`}
          </>
        )}
      </p>

      <h4 className="px-5 pt-6 font-headline text-lg font-extrabold text-primary">What you&apos;ll pass</h4>
      <ol className="px-5 pt-1">
        {walk.stops.map((s) => (
          <li key={`${s.kind}${s.km}`} className="border-b border-outline-variant/40">
            <button
              type="button"
              onClick={() => {
                takeOver();
                stage.current?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
                walkTo(s.km);
              }}
              className="grid min-h-13 w-full grid-cols-[4.75rem_1.5rem_1fr] items-center gap-x-2 py-2 text-left focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="text-sm font-bold tabular-nums text-on-surface-variant">{when(s.km)}</span>
              <span aria-hidden="true" className="material-symbols-outlined text-xl text-primary">{ICONS[s.kind]}</span>
              <span className="min-w-0 leading-snug">
                <span className="block font-bold text-on-surface">{s.name}</span>
                {s.note && <span className="block text-sm text-secondary">{s.note}</span>}
              </span>
            </button>
          </li>
        ))}
        <li>
          <Link href={`/m/${leg.shortCode}`} className="grid min-h-13 grid-cols-[4.75rem_1.5rem_1fr] items-center gap-x-2 py-2 focus-visible:outline-2 focus-visible:outline-primary">
            <span className="text-sm font-bold tabular-nums text-on-surface-variant">{when(length)}</span>
            <span aria-hidden="true" className="material-symbols-outlined text-xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>location_on</span>
            <span className="min-w-0 leading-snug">
              <span className="block font-bold text-primary underline decoration-outline-variant underline-offset-4">{leg.name}</span>
              <span className="block text-sm text-secondary">The next plate to tap</span>
            </span>
          </Link>
        </li>
      </ol>
      {walk.stops.some((s) => ["pub", "cafe", "water", "toilets", "shop"].includes(s.kind)) && (
        <p className="px-5 pt-1 text-sm leading-snug text-secondary">Places close and taps get turned off, so check before you rely on one.</p>
      )}
    </div>
  );
}
