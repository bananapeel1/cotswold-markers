"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Leg } from "@/lib/nextLeg";
import { clock, miles } from "@/lib/legTiming";
import { heightAlong, inkOn, mixAt, paceAlong, skyAt, WORDS } from "@/lib/legScene";
import { sunAltitude, sunTimes } from "@/lib/launch/sun";
import { ukDate } from "@/content/launch";

/** The path stays this far from the card's edges: half the slider's thumb, so finger and walker line up. */
const INSET = 24;
const inset = (f: number) => `calc(${INSET}px + (100% - ${INSET * 2}px) * ${f.toFixed(4)})`;

// Drawing units: 1000 along the path. Heights are shares of the scene, in thousandths.
const HILL_TOP = 540;
const HILL_LOW = 760;
/** A leg with less rise than this is drawn flatter, so a level walk looks level. */
const FULL_RISE_M = 140;

const STARS = [
  [6, 42], [17, 37], [27, 48], [38, 40], [49, 46], [57, 36], [66, 43], [74, 37], [84, 24], [91, 34], [95, 8], [88, 47],
];

const line = (points: [number, number][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** The hill between here and there, from its real heights, with the signal along it. */
function useHill(leg: Leg, beyond: Leg | undefined, network: number) {
  return useMemo(() => {
    const height = heightAlong(leg.shape);
    const lo = Math.min(...leg.shape);
    const hi = Math.max(...leg.shape);
    const spread = Math.max(FULL_RISE_M, hi - lo);
    const middle = HILL_LOW - ((HILL_LOW - HILL_TOP) * (1 - (hi - lo) / spread)) / 2;
    const y = (f: number) => middle - ((height(f) - lo) / spread) * (HILL_LOW - HILL_TOP);

    const N = 160;
    const ridge = Array.from({ length: N + 1 }, (_, i): [number, number] => [(i / N) * 1000, y(i / N)]);
    // On past both ends, so the hill reaches the edges of the card
    const wide: [number, number][] = [[-400, ridge[0][1] + 14], ...ridge, [1400, ridge[N][1] + 14]];
    const outline = line(wide);

    // Contour lines, easing out to level as they go down
    const mean = ridge.reduce((sum, [, v]) => sum + v, 0) / ridge.length;
    const contours = [1, 2, 3, 4, 5, 6, 7].map((k) =>
      line(wide.map(([x, v]) => [x, mean + (v - mean) * 0.84 ** k + k * 22 + k * k * 2.5]))
    );

    // The path in pieces: solid with good signal, dotted without
    const steps = leg.weakAt.length - 1;
    const isWeak = (i: number) =>
      network >= 0 && (parseInt(leg.weakAt[Math.min(steps, Math.floor((i / N) * steps))], 16) & (1 << network)) > 0;
    const pieces: { weak: boolean; d: string }[] = [];
    for (let i = 0; i < N; ) {
      let j = i + 1;
      while (j < N && isWeak(j) === isWeak(i)) j++;
      pieces.push({ weak: isWeak(i), d: line(ridge.slice(i, j + 1)) });
      i = j;
    }

    // The leg after this one, as the skyline behind
    let skyline = "";
    if (beyond && beyond.shape.length > 2) {
      const next = heightAlong(beyond.shape);
      const [a, b] = [Math.min(...beyond.shape), Math.max(...beyond.shape)];
      const rise = Math.max(FULL_RISE_M, b - a);
      skyline = line(Array.from({ length: 61 }, (_, i): [number, number] => [
        -100 + i * 20, HILL_TOP + 90 - ((next(i / 60) - a) / rise) * 150,
      ])) + "L1100 1000L-100 1000Z";
    }

    return { y, height, outline, fill: `${outline}L1400 1000L-400 1000Z`, contours, pieces, skyline };
  }, [leg, beyond, network]);
}

/**
 * The walk to the next marker as a picture: its real climb, under the sky the
 * walker will have. Drag the walker along to see the time, height and light at
 * any point. It opens by walking there once, and rests at the far end.
 */
export default function LegScene({
  leg, beyond, now, minutes, lat, lng, network, children,
}: {
  leg: Leg;
  beyond?: Leg;
  /** 0 until the phone's clock is known. */
  now: number;
  minutes: number;
  lat: number;
  lng: number;
  /** Index of the walker's network, or -1. */
  network: number;
  children: ReactNode;
}) {
  const scene = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const [f, setF] = useState(1);
  const hill = useHill(leg, beyond, network);
  const share = useMemo(() => paceAlong(leg.shape, leg.km), [leg]);

  // Walk there once, when the card comes into view and again when the leg changes
  useEffect(() => {
    const el = scene.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        const start = performance.now();
        const step = (t: number) => {
          const p = Math.min(1, Math.max(0, (t - start) / 2600));
          setF(p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);
          if (p < 1) frame.current = requestAnimationFrame(step);
        };
        frame.current = requestAnimationFrame(step);
      },
      { threshold: 0.55 }
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [leg]);

  // To 5 minutes, like the headline: the minute would promise too much
  const about = (d: Date) => clock(new Date(Math.round(d.valueOf() / 300_000) * 300_000));
  const timeAt = (at: number) => new Date(now + share(at) * minutes * 60_000);
  const moment = timeAt(f);
  const altitude = now ? sunAltitude(moment, lat, lng) : 20;
  const sky = skyAt(altitude);
  const ink = inkOn(sky);
  const dark = Math.min(1, Math.max(0, (-altitude - 3) / 5));

  const { rise, set } = sunTimes(ukDate(moment), lat, lng);
  const dayPart = (moment.valueOf() - rise.valueOf()) / (set.valueOf() - rise.valueOf());

  // Where on the path the sun goes down, if it does before they arrive
  let sunsetAt = -1;
  if (now && now < set.valueOf() && timeAt(1) > set)
    for (sunsetAt = 0; sunsetAt < 1 && timeAt(sunsetAt) < set; ) sunsetAt += 0.01;

  // Its label hangs clear of the path, below the lowest ground it spans
  const sunsetLabel = Math.max(...[-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => hill.y(Math.min(1, Math.max(0, sunsetAt + d * (d < 0 ? sunsetAt : 1 - sunsetAt))))));

  const top = hill.y(f) / 10;
  const metres = Math.round(hill.height(f));
  const stroke = { fill: "none", vectorEffect: "non-scaling-stroke", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const plot = { left: INSET, width: `calc(100% - ${INSET * 2}px)` };

  return (
    <div
      ref={scene}
      className="relative h-[24.5rem] select-none overflow-hidden"
      style={{ background: `linear-gradient(${sky.top}, ${mixAt(sky.top, sky.low, WORDS)} 40%, ${sky.low} 68%)` }}
    >
      {dark > 0 && (
        <div aria-hidden="true" className="absolute inset-0" style={{ opacity: dark }}>
          {STARS.map(([x, y], i) => (
            <span
              key={x}
              className="leg-star absolute rounded-full bg-white"
              style={{ left: `${x}%`, top: `${y}%`, width: i % 3 ? 2 : 3, height: i % 3 ? 2 : 3, animationDelay: `${-i * 0.7}s` }}
            />
          ))}
        </div>
      )}

      {/* The sun: left to right through the day, and higher with its real height, but clear of the words */}
      {now > 0 && altitude > -7 && (
        <div
          aria-hidden="true"
          className="absolute size-72 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: `${30 + Math.min(1, Math.max(0, dayPart)) * 48}%`,
            top: `${altitude < 5 ? 58 - altitude * 1.6 : Math.max(42, 50 - (altitude - 5) * 0.2)}%`,
            background: `radial-gradient(circle, #fffaf0 0 8%, ${altitude < 6 ? "#ffdf9e" : "#fff6da"} 8.6%, rgb(255 226 160 / .45) 12%, rgb(255 214 140 / 0) 66%)`,
          }}
        />
      )}

      <div className="relative z-10 px-5 pt-4" style={{ color: ink }}>{children}</div>

      <svg aria-hidden="true" className="absolute inset-y-0 h-full overflow-visible" style={plot} viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <defs>
          <linearGradient id="leg-hill" gradientUnits="userSpaceOnUse" x1="0" y1={HILL_TOP} x2="0" y2="1000">
            <stop offset="0" stopColor={sky.hill} />
            <stop offset="1" stopColor={sky.base} />
          </linearGradient>
          {/* Further hills fade into haze towards their feet */}
          <linearGradient id="leg-far" gradientUnits="userSpaceOnUse" x1="0" y1={HILL_TOP - 60} x2="0" y2={HILL_LOW}>
            <stop offset="0" stopColor={mixAt(sky.far, sky.low, 0.2)} />
            <stop offset="1" stopColor={mixAt(sky.far, sky.low, 0.75)} />
          </linearGradient>
          <clipPath id="leg-walked">
            <rect x="-20" y="0" width={20 + f * 1000 + (f === 1 ? 20 : 0)} height="1000" />
          </clipPath>
        </defs>
        {hill.skyline && <path d={hill.skyline} fill="url(#leg-far)" />}
        <path d={hill.fill} fill="url(#leg-hill)" />
        {hill.contours.map((d, k) => (
          <path key={k} d={d} {...stroke} stroke="#d9f2c4" strokeOpacity={0.24 - k * 0.025} strokeWidth="1" />
        ))}
        {/* Still to walk, then walked: the marker orange */}
        <path d={hill.outline} {...stroke} stroke="#fdf3df" strokeOpacity="0.35" strokeWidth="1.5" />
        <g clipPath="url(#leg-walked)">
          {hill.pieces.map(({ weak, d }, i) => (
            <path key={i} d={d} {...stroke} stroke={weak ? "#fff3e0" : "#ff8a3d"} strokeWidth="4" strokeDasharray={weak ? "0.1 8" : undefined} />
          ))}
        </g>
      </svg>

      {/* The next marker's post */}
      <svg
        aria-hidden="true"
        viewBox="0 0 22 46"
        className="absolute h-[60px] w-[29px] -translate-x-1/2 -translate-y-full"
        style={{ left: inset(1), top: `calc(${hill.y(1) / 10}% + 3px)` }}
      >
        <path d="M7 46V5l4-4 4 4v41z" fill="#6d4a2c" />
        <path d="M11 1l4 4v41h-4z" fill="#543720" />
        <circle cx="11" cy="16" r="8" fill="#f3eee2" stroke="#154212" strokeWidth="1.4" />
        <circle cx="11" cy="16" r="4.6" fill="none" stroke="#154212" />
        <circle cx="11" cy="16" r="1.7" fill="#c2410c" />
      </svg>

      {sunsetAt >= 0 && sunsetAt < 0.9 && (
        <>
          <span
            aria-hidden="true"
            className="absolute w-px bg-[#ffd9a8]"
            style={{ left: inset(sunsetAt), top: `${hill.y(sunsetAt) / 10}%`, height: `calc(${(sunsetLabel - hill.y(sunsetAt)) / 10}% + 14px)` }}
          />
          <p
            className="absolute whitespace-nowrap text-sm font-bold text-[#ffd9a8]"
            style={{ left: inset(sunsetAt), top: `calc(${sunsetLabel / 10}% + 14px)`, transform: `translateX(-${sunsetAt * 100}%)` }}
          >
            Sunset {clock(set)}
          </p>
        </>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 px-5 pb-4 text-sm leading-snug text-[#eef6e6]">
        <p className="whitespace-nowrap">You&apos;re here<br /><span className="tabular-nums text-[#cfe3c2]">{leg.shape[0]} m</span></p>
        <p className="text-right">{leg.name}<br /><span className="tabular-nums text-[#cfe3c2]">{leg.shape[leg.shape.length - 1]} m</span></p>
      </div>

      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={f}
        onChange={(e) => {
          cancelAnimationFrame(frame.current);
          setF(Number(e.target.value));
        }}
        aria-label={`Along the way to ${leg.name}`}
        aria-valuetext={`${miles(leg.km * f)} on, ${metres} metres up${now ? `, about ${about(moment)}` : ""}`}
        className="leg-range absolute inset-x-0 bottom-0 m-0 h-[52%] w-full"
      />
      <div
        aria-hidden="true"
        className="leg-walker pointer-events-none absolute"
        style={{ left: inset(f), top: `${top}%` }}
      >
        <span className="leg-dot absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[0_3px_10px_rgb(0_0_0/.35)]">
          <svg viewBox="0 0 16 10" className="w-4 text-[#c2410c]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 1.5 1 5l3.5 3.5M11.5 1.5 15 5l-3.5 3.5" />
          </svg>
        </span>
        <span
          className="absolute whitespace-nowrap rounded-full bg-white px-3 py-1 text-sm font-bold tabular-nums text-[#154212] shadow-[0_3px_10px_rgb(0_0_0/.2)]"
          // At the far end the headline already says it
          style={{ bottom: 22, transform: `translateX(-${8 + f * 84}%)`, visibility: now && f < 1 ? "visible" : "hidden" }}
        >
          {about(moment)}<span className="font-medium text-[#50574b]">, {metres} m</span>
        </span>
      </div>
    </div>
  );
}
