import type { Marker, POI, POIType } from "@/data/types";
import profile from "@/data/trail-profile.json";
import land from "@/data/trail-landscape.json";
import { profileIndex, type Heading, type NextLegs } from "@/lib/nextLeg";
import { miles } from "@/lib/legTiming";
import { crestY, onMap } from "@/lib/way";

/**
 * What a walker passes between two markers, in order, and the line of the hill
 * for the painting. Server only, like nextLeg: the page gets the small result.
 */

export type StopKind = Extract<POIType, "pub" | "cafe" | "water" | "toilets" | "shop" | "historic"> | "wood" | "road" | "place" | "top";
export interface Stop {
  /** Along the leg, from where they stand. */
  km: number;
  kind: StopKind;
  name: string;
  note?: string;
}
export interface Walk {
  /** Km from Chipping Campden. */
  from: number;
  to: number;
  /** The path's height in the painting every 100 m, in walking order. */
  crest: number[];
  stops: Stop[];
  /** This post, the next one, and the one after when it is close enough to see. */
  posts: { name: string; km: number; y: number }[];
}

const { pts, heights, stepKm } = profile;
const LAST = heights.length - 1;
/** The same smoothing as the painter's, or the walker would float above the path. */
const smooth = heights.map((_, i) => {
  let sum = 0;
  let n = 0;
  for (let k = -3; k <= 3; k++) {
    const w = 4 - Math.abs(k);
    sum += heights[Math.min(LAST, Math.max(0, i + k))] * w;
    n += w;
  }
  return sum / n;
});

/** Where a marker stands on the painted map: on the path as painted, which is smoothed. */
export function onPaintedMap(marker: Pick<Marker, "latitude" | "longitude" | "elevation_m">): { x: number; y: number } {
  const i = profileIndex(marker.latitude, marker.longitude);
  if (i === null) return onMap(marker.latitude, marker.longitude, marker.elevation_m);
  let [x, y, n] = [0, 0, 0];
  for (let k = -16; k <= 16; k++) {
    const j = Math.min(LAST, Math.max(0, i + k));
    const w = 17 - Math.abs(k);
    const p = onMap(pts[j][0], pts[j][1], heights[j]);
    x += p.x * w;
    y += p.y * w;
    n += w;
  }
  return { x: Math.round((x / n) * 100) / 100, y: Math.round((y / n) * 100) / 100 };
}

const NEAR_KM = 0.3;
const MOST = 7;
/** What matters most to someone on foot, when there is more than fits. */
const WORTH: Record<StopKind, number> = {
  toilets: 9, water: 9, pub: 8, cafe: 8, top: 7, place: 7, road: 6, wood: 5, historic: 4, shop: 3,
};

function besideLine(lat: number, lng: number): { i: number; off: number } | null {
  const i = profileIndex(lat, lng);
  if (i === null) return null;
  const [a, b] = pts[i];
  const kmPerLng = 111.32 * Math.cos((lat * Math.PI) / 180);
  return { i, off: Math.hypot((a - lat) * 111.2, (b - lng) * kmPerLng) };
}

function poiNote(poi: POI, off: number): string | undefined {
  const known = poi.verification?.status === "verified";
  const hours = poi.openingHours && poi.openingHours.length <= 60 ? poi.openingHours : null;
  return [
    off >= 0.1 && `${Math.round(off * 20) * 50} m off the path`,
    known && hours,
  ].filter(Boolean).join(". ") || undefined;
}

export function stopsBetween(from: number, to: number, pois: POI[]): Stop[] {
  const dir = to > from ? 1 : -1;
  const length = Math.abs(to - from) * stepKm;
  const along = (km: number) => Math.round((km - from * stepKm) * dir * 10) / 10;
  const inside = (km: number) => km >= 0.1 && km <= length;
  const found: (Stop & { off: number })[] = [];

  for (const poi of pois) {
    if (!(poi.type in WORTH)) continue;
    const at = besideLine(poi.latitude, poi.longitude);
    if (!at || at.off > NEAR_KM || !inside(along(at.i * stepKm))) continue;
    found.push({ km: along(at.i * stepKm), kind: poi.type as StopKind, name: poi.name, note: poiNote(poi, at.off), off: at.off });
  }
  for (const [start, end] of land.woods) {
    const [a, b] = dir > 0 ? [along(start), along(end)] : [along(end), along(start)];
    const [enter, leave] = [Math.max(0, a), Math.min(length, b)];
    if (leave - enter < 0.3) continue;
    found.push({ km: Math.max(0.1, enter), kind: "wood", name: "Into the woods", note: `Trees for about ${miles(leave - enter)}`, off: 0 });
  }
  for (const [km, ref] of land.roads as [number, string][])
    if (inside(along(km))) found.push({ km: along(km), kind: "road", name: `The ${ref}`, note: "Main road. Take care", off: 0 });
  for (const [km, name] of land.places as [number, string][])
    if (along(km) >= 0.4 && inside(along(km))) found.push({ km: along(km), kind: "place", name, off: 0 });

  let top = from;
  for (let i = from; i !== to + dir; i += dir) if (heights[i] > heights[top]) top = i;
  if (heights[top] - heights[from] >= 20 && heights[top] - heights[to] >= 20)
    found.push({ km: along(top * stepKm), kind: "top", name: "Highest point", note: `${heights[top]} m above the sea`, off: 0 });

  // A town has five cafés: the one nearest the path stands for them all
  const kept: typeof found = [];
  for (const stop of [...found].sort((a, b) => WORTH[b.kind] - WORTH[a.kind] || a.off - b.off))
    if (!kept.some((k) => k.kind === stop.kind && Math.abs(k.km - stop.km) < 1)) kept.push(stop);
  return kept
    .slice(0, MOST)
    .sort((a, b) => a.km - b.km)
    .map(({ km, kind, name, note }) => ({ km, kind, name, ...(note && { note }) }));
}

export function legWalks(marker: Marker, markers: Marker[], legs: NextLegs, pois: POI[]): Partial<Record<Heading, Walk>> {
  const here = profileIndex(marker.latitude, marker.longitude);
  if (here === null) return {};
  const out: Partial<Record<Heading, Walk>> = {};
  for (const heading of ["bath", "campden"] as const) {
    const ahead = legs[heading]?.ahead;
    if (!ahead) continue;
    const posts = [marker, ...ahead.map((l) => markers.find((m) => m.id === l.id)!)]
      .map((m) => ({ name: m.name, i: profileIndex(m.latitude, m.longitude)! }));
    const there = posts[1].i;
    const dir = there > here ? 1 : -1;
    out[heading] = {
      from: here * stepKm,
      to: there * stepKm,
      crest: Array.from({ length: Math.abs(there - here) + 1 }, (_, k) => Math.round(crestY(smooth[here + k * dir]) * 10) / 10),
      stops: stopsBetween(here, there, pois),
      posts: posts
        .filter(({ i }, k) => k < 2 || Math.abs(i - there) * stepKm < 1.7)
        .map(({ name, i }) => ({ name, km: i * stepKm, y: Math.round(crestY(smooth[i])) })),
    };
  }
  return out;
}
