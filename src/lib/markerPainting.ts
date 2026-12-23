import { sunAltitude, sunTimes } from "@/lib/launch/sun";
import { ukDate } from "@/content/launch";
import VIEWS from "@/data/painting-views.json";

/**
 * The watercolour at the top of each marker page: which painting to show for
 * the season, and how far the light has gone towards sunset or night. The
 * skylines are measured from height data; what stands in front is imagined.
 */

export type Season = "spring" | "summer" | "autumn" | "winter" | "snow";
export const SEASONS: Season[] = ["spring", "summer", "autumn", "winter", "snow"];

export interface Hill { name: string; miles: number; /** Per cent across and down the painting */ x: number; y: number }
export interface PaintingView { /** Compass bearing the painting looks towards */ az: number; hills: Hill[] }

/** null for a marker nobody has painted yet: the page then opens with its name, as before. */
export const paintingView = (shortCode: string): PaintingView | null =>
  (VIEWS as Record<string, PaintingView>)[shortCode.toUpperCase()] ?? null;

// Phones keep these for a week, so repainting means a new folder: v2, v3…
const DIR = "/images/paint/v1";
export const paintingFiles = (shortCode: string, season: Season) => {
  const base = `${DIR}/${shortCode.toUpperCase()}`;
  return { ink: `${base}-ink.webp`, mask: `${base}-mask.webp`, colour: `${base}-${season}.webp` };
};
/** The same picture for the collection: 480 px wide, about 18 KB. */
export const smallPainting = (shortCode: string, paint: Season | "ink") => `/images/paint/small-v1/${shortCode.toUpperCase()}-${paint}.webp`;
export const SKIES = { gold: `${DIR}/sky-gold.webp`, night: `${DIR}/sky-night.webp` };

/** WMO weather codes, as Open-Meteo sends them. */
const isSnow = (code?: number) => code !== undefined && ((code >= 71 && code <= 77) || code === 85 || code === 86);
export const isRain = (code?: number) => code !== undefined && !isSnow(code) && code >= 51 && code <= 99;

export function seasonFor(now: Date, weatherCode?: number): Season {
  if (isSnow(weatherCode)) return "snow";
  const day = ukDate(now).slice(5);
  if (day >= "12-01" || day < "03-01") return "winter";
  if (day < "06-01") return "spring";
  return day < "09-15" ? "summer" : "autumn"; // the beeches turn from mid-September
}

const ramp = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export interface Light { /** 0 to 1 */ gold: number; night: number; altitude: number }

/** Gold from 6° above the horizon, night from just below it to the end of dusk. */
export function lightAt(now: Date, lat: number, lng: number): Light {
  const altitude = sunAltitude(now, lat, lng);
  return { gold: ramp(6, 0.5, altitude), night: ramp(-2, -8, altitude), altitude };
}

/** The sun's compass bearing: the same sum as its height, turned sideways. */
export function sunBearing(now: Date, lat: number, lng: number): number {
  const rad = Math.PI / 180;
  const { rise, set } = sunTimes(ukDate(now), lat, lng);
  const noon = (rise.valueOf() + set.valueOf()) / 2;
  const hour = ((now.valueOf() - noon) / 3_600_000) * 15 * rad;
  const alt = sunAltitude(now, lat, lng) * rad;
  const noonAlt = sunAltitude(new Date(noon), lat, lng) * rad;
  const dec = noonAlt - (90 - lat) * rad;
  const south = Math.atan2(Math.sin(hour) * Math.cos(dec), Math.cos(hour) * Math.cos(dec) * Math.sin(lat * rad) - Math.sin(dec) * Math.cos(lat * rad));
  return Number.isNaN(alt) ? 180 : (south / rad + 180 + 360) % 360;
}

/** Where the sun stands in the painting, 0 to 1 from the top left. null when it is out of the picture. */
export function sunInView(view: PaintingView, now: Date, lat: number, lng: number): [number, number] | null {
  const altitude = sunAltitude(now, lat, lng);
  if (altitude < -1.5 || altitude > 7) return null;
  const off = ((sunBearing(now, lat, lng) - view.az + 540) % 360) - 180;
  const x = (900 + off * 18) / 1800;
  if (x < 0.04 || x > 0.96) return null;
  // The painter's own scale: low angles are stretched, so far hills can be seen
  return [x, (505 - Math.sign(altitude) * 132 * Math.abs(altitude) ** 0.62) / 1200];
}

/** "a winter sunset", "an autumn night in the rain" */
export function sceneText(season: Season, light: Light, rain: boolean, morning: boolean): string {
  const word = season === "snow" ? "snowy" : season;
  const time = light.night > 0.5 ? "night" : light.gold > 0.5 ? (morning ? "sunrise" : "sunset") : "day";
  return `${word === "autumn" ? "an" : "a"} ${word} ${time}${rain && season !== "snow" ? " in the rain" : ""}`;
}
