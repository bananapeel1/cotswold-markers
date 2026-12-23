import { haversineDistance } from "@/lib/geo";
import gaugeList from "@/data/rain-gauges.json";
import type { Ground } from "@/lib/legTiming";

/**
 * Rain measured near a marker over the last three days, from the Environment
 * Agency's rain gauges (open data, no key). Gauges report once or twice a day,
 * so this is recent rain, not live rain. The gauges ship with the app
 * (scripts/build-rain-gauges.mjs); each one's readings are cached for an hour.
 */

const API = "https://environment.data.gov.uk/flood-monitoring/id/stations";
const DAYS = 3;
const DAY_MS = 864e5;
const MAX_MILES = 12;
/** Readings come every 15 minutes; with less than this share of them, try another gauge. */
const MIN_COVER = 0.75;

export interface Gauge {
  notation: string;
  lat: number;
  long: number;
}
export interface Reading {
  dateTime: string;
  measure: string;
  value: unknown;
}

async function items<T>(url: string, revalidate: number): Promise<T[]> {
  const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`Rainfall API answered ${res.status}`);
  const body = (await res.json()) as { items?: T[] };
  return body.items ?? [];
}

export function nearestGauges(gauges: Gauge[], lat: number, lng: number, count = 3): Gauge[] {
  return gauges
    .filter((g) => /^[\w-]+$/.test(g.notation) && typeof g.lat === "number" && typeof g.long === "number")
    .map((g) => ({ g, miles: haversineDistance(lat, lng, g.lat, g.long) }))
    .filter(({ miles }) => miles <= MAX_MILES)
    .sort((a, b) => a.miles - b.miles)
    .slice(0, count)
    .map(({ g }) => g);
}

/** Total rain over the three days up to the newest reading, or null when there are too few readings. */
export function totalRain(readings: Reading[], now: number): Ground | null {
  // A station can hold two gauges: use the one with most readings, never their sum.
  const byMeasure = new Map<string, Map<number, number>>();
  for (const r of readings) {
    const t = Date.parse(r.dateTime);
    if (typeof r.value !== "number" || r.value < 0 || r.value > 50 || !(t <= now)) continue;
    if (!byMeasure.has(r.measure)) byMeasure.set(r.measure, new Map());
    byMeasure.get(r.measure)!.set(t, r.value);
  }
  const best = [...byMeasure.values()].sort((a, b) => b.size - a.size)[0];
  if (!best) return null;

  const newest = Math.max(...best.keys());
  if (now - newest > 1.5 * DAY_MS) return null;
  const within = [...best].filter(([t]) => t > newest - DAYS * DAY_MS);
  if (within.length < DAYS * 96 * MIN_COVER) return null;
  const mm = within.reduce((sum, [, v]) => sum + v, 0);
  return { mm: Math.round(mm * 10) / 10, days: DAYS, asOf: new Date(newest).toISOString() };
}

export async function groundNear(lat: number, lng: number, now = Date.now()): Promise<Ground | null> {
  const gauges = nearestGauges(gaugeList, lat, lng);
  // Whole days, so the address (and its cached copy) stays the same through the day
  const since = new Date(now - (DAYS + 2) * DAY_MS).toISOString().slice(0, 10);
  const read = async ({ notation }: Gauge) => {
    const url = `${API}/${notation}/readings?parameter=rainfall&since=${since}T00:00:00Z&_limit=2000`;
    return totalRain(await items<Reading>(url, 3600).catch(() => []), now);
  };
  // All at once, since a gauge can take seconds to answer; the nearest one with enough readings counts
  const answers = await Promise.all(gauges.map(read));
  return answers.find(Boolean) ?? null;
}
