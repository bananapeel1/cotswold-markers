import type { Marker, POI } from "@/data/types";
import profile from "@/data/trail-profile.json";
import land from "@/data/trail-landscape.json";
import { profileIndex, type Heading, type NextLegs } from "@/lib/nextLeg";
import { miles, paceAlong } from "@/lib/legTiming";
import { haversineDistance } from "@/lib/geo";
import { SERVICES, onMap, type StopKind } from "@/lib/way";

/** What a walker passes between two markers, in order. Server only, like nextLeg: the page gets the small result. */

export interface Stop {
  /** Along the leg, from where they stand. */
  km: number;
  /** How much of the walking time is behind them there, 0 to 1. */
  share: number;
  kind: StopKind;
  name: string;
  note?: string;
}
export interface Walk {
  stops: Stop[];
  /** What they'll find within a few minutes of the next marker. */
  there: (keyof typeof SERVICES)[];
}

const { pts, heights, stepKm } = profile;
const LAST = heights.length - 1;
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
/** What is this close to either marker belongs to it, not to the walk between. */
const AT_KM = 0.25;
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

export function walkBetween(from: number, to: number, pois: POI[]): Walk {
  const dir = to > from ? 1 : -1;
  const length = Math.abs(to - from) * stepKm;
  const along = (km: number) => Math.round((km - from * stepKm) * dir * 10) / 10;
  const inside = (km: number) => km > AT_KM && km < length - AT_KM;
  const pace = paceAlong(Array.from({ length: Math.abs(to - from) + 1 }, (_, k) => heights[from + k * dir]), length);
  const there = new Set<string>();
  const found: (Omit<Stop, "share"> & { off: number })[] = [];

  for (const poi of pois) {
    if (!(poi.type in WORTH)) continue;
    const at = besideLine(poi.latitude, poi.longitude);
    if (!at || at.off > NEAR_KM) continue;
    if (Math.abs(along(at.i * stepKm) - length) <= AT_KM) there.add(poi.type);
    if (!inside(along(at.i * stepKm))) continue;
    found.push({ km: along(at.i * stepKm), kind: poi.type as StopKind, name: poi.name, note: poiNote(poi, at.off), off: at.off });
  }
  for (const [start, end] of land.woods) {
    const [a, b] = dir > 0 ? [along(start), along(end)] : [along(end), along(start)];
    const [enter, leave] = [Math.max(0, a), Math.min(length, b)];
    if (leave - enter < 0.3) continue;
    found.push({ km: Math.max(0.1, Math.round(enter * 10) / 10), kind: "wood", name: "Into the woods", note: `Trees for about ${miles(leave - enter)}`, off: 0 });
  }
  for (const [km, ref] of land.roads as [number, string][])
    if (inside(along(km))) found.push({ km: along(km), kind: "road", name: `The ${ref}`, note: "Main road. Take care", off: 0 });
  for (const [km, name] of land.places as [number, string][])
    if (inside(along(km))) found.push({ km: along(km), kind: "place", name, off: 0 });

  let top = from;
  for (let i = from; i !== to + dir; i += dir) if (heights[i] > heights[top]) top = i;
  if (heights[top] - heights[from] >= 20 && heights[top] - heights[to] >= 20)
    found.push({ km: along(top * stepKm), kind: "top", name: "Highest point", note: `${heights[top]} m above the sea`, off: 0 });

  // A town has five cafés: the one nearest the path stands for them all
  const kept: typeof found = [];
  for (const stop of [...found].sort((a, b) => WORTH[b.kind] - WORTH[a.kind] || a.off - b.off))
    if (!kept.some((k) => k.kind === stop.kind && Math.abs(k.km - stop.km) < 1)) kept.push(stop);
  return {
    stops: kept
      .slice(0, MOST)
      .sort((a, b) => a.km - b.km)
      .map(({ km, kind, name, note }) => ({ km, share: Math.round(pace(km / length) * 1000) / 1000, kind, name, ...(note && { note }) })),
    there: (Object.keys(SERVICES) as (keyof typeof SERVICES)[]).filter((k) => there.has(k)),
  };
}

export function legWalks(marker: Marker, markers: Marker[], legs: NextLegs, pois: POI[]): Partial<Record<Heading, Walk>> {
  const here = profileIndex(marker.latitude, marker.longitude);
  if (here === null) return {};
  const out: Partial<Record<Heading, Walk>> = {};
  for (const heading of ["bath", "campden"] as const) {
    const next = markers.find((m) => m.id === legs[heading]?.ahead[0]?.id);
    if (next) out[heading] = walkBetween(here, profileIndex(next.latitude, next.longitude)!, pois);
  }
  return out;
}

export type Service = keyof typeof SERVICES;
const CLOSE_MILES = 0.25;
/** What is about five minutes or less from each of the next posts, both ways. */
export function servicesAhead(markers: Marker[], legs: NextLegs, pois: POI[]): Record<string, Service[]> {
  const ids = new Set([legs.bath, legs.campden].flatMap((l) => l?.ahead.map((a) => a.id) ?? []));
  return Object.fromEntries(
    markers.filter((m) => ids.has(m.id)).map((m) => {
      const near = new Set<string>(pois.filter((p) => haversineDistance(m.latitude, m.longitude, p.latitude, p.longitude) <= CLOSE_MILES).map((p) => p.type));
      return [m.id, (Object.keys(SERVICES) as Service[]).filter((k) => near.has(k))];
    })
  );
}
