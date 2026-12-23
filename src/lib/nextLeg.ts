import type { Marker } from "@/data/types";
import profile from "@/data/trail-profile.json";

/**
 * Works out the walk from a marker to its neighbours: distance, climb, walking
 * time and weak phone signal, from the 100 m profile of the Cotswold Way.
 * Server only (the profile is 40 KB); the card gets the small result.
 */

export type Heading = "bath" | "campden";
export const NETWORKS = profile.networks;

export interface Leg {
  id: string;
  shortCode: string;
  name: string;
  km: number;
  upM: number;
  downM: number;
  /** Walking time at an average pace, without stops. */
  minutes: number;
  /** Km without good predicted signal, in the order of NETWORKS. */
  weakKm: number[];
  /** Heights in metres at even steps along the leg, for drawing the hill. */
  shape: number[];
  /** Networks without good signal at each of those steps: one hex digit, a bit per network. */
  weakAt: string;
}

export interface HeadingLegs {
  /** From this marker to each of the next few, nearest first. */
  ahead: Leg[];
  /** Average time from each of the last few markers to this one, nearest first. */
  behind: { id: string; minutes: number }[];
}

export type NextLegs = Partial<Record<Heading, HeadingLegs>>;

const { pts, stepKm, weak } = profile;
/** Further than this from the line, a marker's position can't be trusted. */
const MAX_OFF_LINE_KM = 0.5;
/** Enough to draw a hill well, few enough to keep the page light. */
const MAX_STEPS = 64;

/** Averaged over 300 m, so bumps in the height data don't add up to a hill. */
const heights = profile.heights.map((_, i, h) => {
  const near = h.slice(Math.max(0, i - 1), i + 2);
  return near.reduce((a, b) => a + b, 0) / near.length;
});

/** Average pace: 4.8 km/h, plus a minute for every 10 m of climb. */
export const walkMinutes = (km: number, upM: number) => km * 12.5 + upM / 10;

/** Index of the profile point nearest a position, or null when it is off the line. */
export function profileIndex(lat: number, lng: number): number | null {
  const kmPerLng = 111.32 * Math.cos((lat * Math.PI) / 180);
  let best = -1;
  let bestSq = MAX_OFF_LINE_KM ** 2;
  pts.forEach(([a, b], i) => {
    const sq = ((a - lat) * 111.2) ** 2 + ((b - lng) * kmPerLng) ** 2;
    if (sq < bestSq) [best, bestSq] = [i, sq];
  });
  return best < 0 ? null : best;
}

function measure(from: number, to: number) {
  const dir = to > from ? 1 : -1;
  let upM = 0;
  let downM = 0;
  const weakKm = NETWORKS.map(() => 0);
  for (let i = from; i !== to; i += dir) {
    const rise = heights[i + dir] - heights[i];
    if (rise > 0) upM += rise;
    else downM -= rise;
    const bits = parseInt(weak[i], 16);
    weakKm.forEach((_, k) => {
      if (bits & (1 << k)) weakKm[k] += stepKm;
    });
  }
  const km = Math.abs(to - from) * stepKm;
  const steps = Math.min(MAX_STEPS, Math.abs(to - from));
  const at = Array.from({ length: steps + 1 }, (_, s) => Math.round(from + ((to - from) * s) / steps));
  return {
    km: Math.round(km * 10) / 10,
    upM: Math.round(upM),
    downM: Math.round(downM),
    minutes: Math.round(walkMinutes(km, upM)),
    weakKm: weakKm.map((n) => Math.round(n * 10) / 10),
    shape: at.map((i) => Math.round(heights[i])),
    weakAt: at.map((i) => weak[i]).join(""),
  };
}

/** The next markers one way, stopping where the chain ends or runs backwards along the line. */
function chain(start: Marker, startAt: number, byId: Map<string, Marker>, heading: Heading, count: number) {
  const out: { marker: Marker; at: number }[] = [];
  let marker = start;
  let at = startAt;
  while (out.length < count) {
    const id = heading === "bath" ? marker.nextMarkerId : marker.prevMarkerId;
    const next = id ? byId.get(id) : undefined;
    const nextAt = next ? profileIndex(next.latitude, next.longitude) : null;
    if (!next || nextAt === null || (heading === "bath" ? nextAt <= at : nextAt >= at)) break;
    out.push({ marker: next, at: nextAt });
    [marker, at] = [next, nextAt];
  }
  return out;
}

export function nextLegs(marker: Marker, markers: Marker[], count = 3): NextLegs {
  const here = profileIndex(marker.latitude, marker.longitude);
  if (here === null) return {};
  const byId = new Map(markers.map((m) => [m.id, m]));
  const toBath = chain(marker, here, byId, "bath", count);
  const toCampden = chain(marker, here, byId, "campden", count);

  const build = (ahead: typeof toBath, behind: typeof toBath): HeadingLegs | undefined =>
    ahead.length
      ? {
          ahead: ahead.map(({ marker: m, at }) => ({
            id: m.id,
            shortCode: m.shortCode,
            name: m.name,
            ...measure(here, at),
          })),
          behind: behind.map(({ marker: m, at }) => ({ id: m.id, minutes: measure(at, here).minutes })),
        }
      : undefined;

  const bath = build(toBath, toCampden);
  const campden = build(toCampden, toBath);
  return { ...(bath && { bath }), ...(campden && { campden }) };
}
