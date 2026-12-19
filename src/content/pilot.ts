/**
 * The pilot: 20 plates on the first 25 miles of the Cotswold Way, Chipping Campden to
 * Cleeve Common, from 1 March 2027. Plate numbers follow walking order; each points at
 * the marker page it opens. Distances are along the Way from Chipping Campden.
 */
import route from "./pilot-route.json";

export interface PilotPlate {
  /** P01 to P20, in walking order */
  plate: string;
  markerId: string;
  /** km along the Way from Chipping Campden */
  km: number;
  /** keep: an existing page; new: a page made for the pilot; move: an existing page at a better post */
  kind: "keep" | "new" | "move";
  /** A scheduled monument or SSSI the plate stands near: the plate goes on a post outside it */
  protects?: string;
}

export const PILOT_PLATES: PilotPlate[] = [
  { plate: "P01", markerId: "cw-01-chipping-campden", km: 0, kind: "keep" },
  { plate: "P02", markerId: "cw-16-dovers-hill", km: 2.1, kind: "keep" },
  { plate: "P03", markerId: "cw-51-kiftsgate-stone", km: 3.1, kind: "new", protects: "Kiftsgate Stone, a scheduled monument" },
  { plate: "P04", markerId: "cw-17-fish-hill", km: 5.5, kind: "keep" },
  { plate: "P05", markerId: "cw-02-broadway-tower", km: 7.0, kind: "keep" },
  { plate: "P06", markerId: "cw-52-above-broadway", km: 8.6, kind: "new" },
  { plate: "P07", markerId: "cw-03-broadway-village", km: 9.6, kind: "move" },
  { plate: "P08", markerId: "cw-18-snowshill-ridge", km: 12.4, kind: "keep" },
  { plate: "P09", markerId: "cw-53-shenberrow-ridge", km: 14.0, kind: "new", protects: "Shenberrow Hill Camp, a scheduled monument" },
  { plate: "P10", markerId: "cw-54-stanton", km: 16.9, kind: "new" },
  { plate: "P11", markerId: "cw-04-stanway-house", km: 19.3, kind: "move" },
  { plate: "P12", markerId: "cw-55-stanway-hill", km: 21.2, kind: "new" },
  { plate: "P13", markerId: "cw-56-beckbury-camp", km: 23.1, kind: "new", protects: "Beckbury Camp, a scheduled monument" },
  { plate: "P14", markerId: "cw-19-hailes-abbey", km: 25.2, kind: "keep", protects: "Hailes Abbey, a scheduled monument" },
  { plate: "P15", markerId: "cw-05-winchcombe", km: 28.2, kind: "move" },
  { plate: "P16", markerId: "cw-21-sudeley-castle", km: 29.2, kind: "keep" },
  { plate: "P17", markerId: "cw-20-belas-knap", km: 32.3, kind: "keep", protects: "Belas Knap, a scheduled monument" },
  { plate: "P18", markerId: "cw-22-postlip-hall", km: 36.1, kind: "keep" },
  { plate: "P19", markerId: "cw-57-cleeve-ring", km: 38.9, kind: "new", protects: "The Ring and Cleeve Common SSSI" },
  { plate: "P20", markerId: "cw-06-cleeve-hill", km: 39.9, kind: "move", protects: "Cleeve Common SSSI" },
];

export const PILOT_KM = 39.9;
export const PILOT_MILES = 24.8;

/** The plate for a marker, if it is one of the 20. */
export const pilotPlateFor = (markerId: string) => PILOT_PLATES.find((p) => p.markerId === markerId);

/** The Way from P01 to P20 as [lng, lat], about one point every 25 m (OpenStreetMap relation 65239). */
export const PILOT_LINE = route.line as [number, number][];
/** Height above sea level every 100 m as [km, metres] (Copernicus DEM, as on the home page). */
export const PILOT_PROFILE = route.profile as [number, number][];

/** Height in metres at a km along the stretch. */
export function heightAt(km: number): number {
  const p = PILOT_PROFILE;
  let i = 0;
  while (i < p.length - 2 && p[i + 1][0] < km) i++;
  const [k0, h0] = p[i];
  const [k1, h1] = p[i + 1];
  const t = k1 === k0 ? 0 : Math.min(1, Math.max(0, (km - k0) / (k1 - k0)));
  return Math.round(h0 + (h1 - h0) * t);
}

export const kmToMiles = (km: number) => Math.round(km * 0.621371 * 10) / 10;
