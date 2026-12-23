"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useWeather } from "@/hooks/useWeather";
import { createPaintEngine, type PaintEngine } from "@/lib/paintEngine";
import {
  SEASONS, isRain, lightAt, paintingFiles, sceneText, seasonFor, sunBearing, sunInView, type Hill, type Light, type PaintingView, type Season,
} from "@/lib/markerPainting";
import { isPainted, rememberPainted } from "@/lib/paintedMarkers";

// The clock, by the minute. 0 on the server: the page is cached for everyone.
const MINUTE = 60_000;
const tick = () => Math.floor(Date.now() / MINUTE) * MINUTE;
const everyMinute = (cb: () => void) => {
  const t = setInterval(cb, MINUTE);
  document.addEventListener("visibilitychange", cb);
  return () => {
    clearInterval(t);
    document.removeEventListener("visibilitychange", cb);
  };
};

const never = () => () => {};
const fromTap = () => {
  const source = new URLSearchParams(window.location.search).get("source");
  return source === "nfc" || source === "qr";
};

type LightName = "day" | "sunset" | "night";
const LIGHTS: Record<LightName, Light> = {
  day: { gold: 0, night: 0, altitude: 30 },
  sunset: { gold: 1, night: 0, altitude: 0.5 },
  night: { gold: 1, night: 1, altitude: -20 },
};
interface Tried { season?: Season; light?: LightName; rain?: boolean }

const ROWS = [6, 17, 28]; // per cent down the picture: neighbours take turns, so names don't collide

function HillNames({ hills }: { hills: Hill[] }) {
  return (
    <ul className="pointer-events-none absolute inset-0">
      {hills.map((hill, i) => {
        const top = Math.min(ROWS[i % ROWS.length], hill.y - 14);
        return (
          <li key={hill.name} className="absolute" style={{ left: `${hill.x}%`, top: `${top}%`, height: `${hill.y - top}%` }}>
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-px bg-on-surface/70" />
            <span
              className={`absolute top-0 whitespace-nowrap rounded-sm bg-surface/90 px-1.5 py-0.5 text-xs font-bold leading-tight text-on-surface ${
                hill.x > 70 ? "right-0" : hill.x < 20 ? "left-0" : "-translate-x-1/2"
              }`}
            >
              {hill.name} <span className="font-normal">{Math.round(hill.miles)} mi</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const chip =
  "relative min-h-9 rounded-full px-3.5 text-xs font-bold shadow-ambient transition-colors after:absolute after:-inset-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * The view from the post, in watercolour. It waits in ink; a tap of the plate
 * floods it with colour, in the season, light and weather of the moment.
 */
export default function MarkerPainting({
  markerId, shortCode, name, lat, lng, view, preview = false, canTryScenes = false,
}: {
  markerId: string;
  shortCode: string;
  name: string;
  lat: number;
  lng: number;
  view: PaintingView;
  /** Sponsor previews: always in colour, nothing remembered */
  preview?: boolean;
  /** Test sites only: choose another season, light or weather by hand */
  canTryScenes?: boolean;
}) {
  const now = useSyncExternalStore(everyMinute, tick, () => 0);
  const tapped = useSyncExternalStore(never, fromTap, () => false);
  const known = useSyncExternalStore(never, () => preview || isPainted(markerId), () => false);
  const weather = useWeather(lat, lng);

  const [asked, setAsked] = useState(false);
  const [state, setState] = useState<"ink" | "loading" | "painted" | "failed">("ink");
  const [plain, setPlain] = useState(false);
  const [naming, setNaming] = useState(false);
  const [tried, setTried] = useState<Tried>({});
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<PaintEngine | null>(null);

  const wanted = asked || tapped || known;
  const date = new Date(now);
  const season = tried.season ?? (now ? seasonFor(date, weather?.weatherCode) : "summer");
  const light = tried.light ? LIGHTS[tried.light] : now ? lightAt(date, lat, lng) : LIGHTS.day;
  const rain = tried.rain ?? isRain(weather?.weatherCode);
  const sun = tried.light || !now ? null : sunInView(view, date, lat, lng);
  const { gold, night } = light;
  const [sunX, sunY] = sun ?? [null, null];
  const files = paintingFiles(shortCode, season);

  useEffect(() => {
    if (!canvas.current) return;
    const made = createPaintEngine(canvas.current, () => setPlain(true));
    engine.current = made;
    return () => {
      made?.destroy();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    if (!wanted || !now) return;
    const mood = { rain, gold, night, sun: sunX === null || sunY === null ? null : ([sunX, sunY] as [number, number]) };
    // A missing sky only means daylight stays: not worth telling anyone
    engine.current?.setMood(mood).catch(() => {});
  }, [wanted, now, rain, gold, night, sunX, sunY]);

  const { ink, mask, colour } = files;
  const ready = wanted && now > 0;
  // Known already: open in colour. A tap or a press always gets the show.
  const atOnce = known && !tapped && !asked;
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const done = () => {
      if (!live) return;
      setState("painted");
      if (tapped && !preview) rememberPainted(markerId);
    };
    const paint = async () => {
      // A change of season paints over the picture that is there, so leave it up
      setState((was) => (was === "painted" ? was : "loading"));
      if (!engine.current) {
        setPlain(true);
        return done();
      }
      await engine.current.show({ ink, mask, colour }, atOnce ? "at-once" : "flood");
      done();
    };
    paint().catch(() => live && setState((was) => (was === "painted" ? was : "failed")));
    return () => {
      live = false;
    };
  }, [ready, ink, mask, colour, atOnce, tapped, preview, markerId]);

  const painted = state === "painted";
  const scene = sceneText(season, light, rain, !tried.light && sunBearing(date, lat, lng) < 180);

  return (
    <section aria-label={`The view from ${name}, painted`} className="mx-4">
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-md bg-surface shadow-ambient">
        {/* A little larger than its frame, so the torn edge of the paper stays outside. Naming the hills shows all of it. */}
        <div className={`absolute inset-0 transition-transform duration-500 motion-reduce:transition-none ${naming ? "" : "scale-[1.08]"}`}>
        {/* The ink is in the page itself, so there is a picture before any script runs */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ink}
          alt={`Ink and watercolour picture of the view from ${name}, with a walker at the trail post`}
          width={1200}
          height={800}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full text-transparent"
        />
        {plain && painted && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={colour} alt="" onError={() => setState("failed")} className="absolute inset-0 h-full w-full" />
        )}
        <canvas
          ref={canvas}
          width={1200}
          height={800}
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full ${painted && !plain ? "" : "invisible"}`}
        />
        {naming && <HillNames hills={view.hills} />}
        </div>
        <div className="absolute bottom-3 right-3 flex gap-2">
          {(state === "failed" || (!wanted && !painted)) && (
            <button
              type="button"
              className={`${chip} bg-primary text-on-primary hover:bg-primary-container`}
              onClick={() => {
                if (state === "failed" && engine.current) {
                  setState("loading");
                  engine.current.show({ ink, mask, colour }, "flood").then(() => setState("painted"), () => setState("failed"));
                }
                setAsked(true);
              }}
            >
              {state === "failed" ? "Try again" : "See it in colour"}
            </button>
          )}
          {painted && view.hills.length > 0 && (
            <button type="button" aria-pressed={naming} className={`${chip} bg-surface/95 text-primary hover:bg-surface`} onClick={() => setNaming(!naming)}>
              {naming ? "Hide the names" : "Name the hills"}
            </button>
          )}
        </div>
      </div>

      {/* In colour the picture speaks for itself; what it shows is still read out */}
      <p role="status" className={painted ? "sr-only" : "pt-2 text-xs leading-snug text-secondary"}>
        {painted
          ? plain ? "Imagined from the shape of the hills and the stories here." : `${Object.values(tried).some((v) => v !== undefined) ? "Trying out" : "Painted for right now"}: ${scene}.`
          : state === "failed"
            ? "The colour didn't load. Try again where the signal is better."
            : state === "loading"
              ? "Mixing the colours…"
              : "Tap the plate on the post to bring the colour."}
      </p>
      {naming && (
        <p className="pt-2 text-xs leading-snug text-secondary">
          Worked out from height data and drawn taller than life. Trees, walls or haze may hide some of them.
        </p>
      )}

      {canTryScenes && painted && !plain && (
        <details className="pt-2 text-xs text-secondary">
          <summary className="w-fit cursor-pointer">Test sites only: try another day</summary>
          <fieldset className="flex flex-wrap items-center gap-2 pt-2 text-sm">
          <legend className="sr-only">Only on test sites: try another day</legend>
          <select aria-label="Season" className="min-h-11 rounded-md bg-surface-container px-2" value={tried.season ?? ""} onChange={(e) => { const { value } = e.target; setTried((t) => ({ ...t, season: (value || undefined) as Season | undefined })); }}>
            <option value="">Season now</option>
            {SEASONS.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
          <select aria-label="Light" className="min-h-11 rounded-md bg-surface-container px-2" value={tried.light ?? ""} onChange={(e) => { const { value } = e.target; setTried((t) => ({ ...t, light: (value || undefined) as LightName | undefined })); }}>
            <option value="">Light now</option>
            {(Object.keys(LIGHTS) as LightName[]).map((l) => <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>)}
          </select>
          <label className="flex min-h-11 items-center gap-2 px-1">
            <input type="checkbox" checked={rain} onChange={(e) => { const { checked } = e.target; setTried((t) => ({ ...t, rain: checked })); }} /> Rain
          </label>
        </fieldset>
        </details>
      )}
    </section>
  );
}
