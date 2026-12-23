import type { Season } from "@/lib/markerPainting";

/**
 * The whole Cotswold Way painted as one long picture, seen from the side:
 * Chipping Campden on the left, Bath on the right. Hills, woods and villages
 * are where they really are; the rest is imagined. This holds its measurements.
 */

// Phones keep these for a week, so repainting means a new folder: v2, v3…
export const WAY_DIR = "/images/way/v1";
export const WAY = { pxPerKm: 420, tileW: 1200, tileH: 600, tiles: 58 };

export type Paint = Season | "ink";
export const wayTile = (i: number, paint: Paint) => `${WAY_DIR}/${String(i).padStart(2, "0")}-${paint}.webp`;
export const wayMap = (paint: Paint) => `${WAY_DIR}/map-${paint}.webp`;
export const WALKER = `${WAY_DIR}/walker.webp`;
export const POST = { ink: `${WAY_DIR}/post-ink.webp`, colour: `${WAY_DIR}/post.webp` };

/** The painter's own scale: how far down a tile the path runs at a height in metres. */
export const crestY = (metres: number) => 0.6 * (762 - 1.25 * (metres - 25));
export const metresAt = (y: number) => 25 + (762 - y / 0.6) / 1.25;

/** Path height between two 100 m steps, on the curve the painter used. */
export function crestAt(crest: number[], km: number): number {
  const x = Math.min(crest.length - 1, Math.max(0, km * 10));
  const i = Math.min(crest.length - 2, Math.floor(x));
  const t = x - i;
  return crest[i] + (crest[i + 1] - crest[i]) * t * t * (3 - 2 * t);
}

/** Tiles needed to show a stretch, with some to spare at both ends. */
export function tilesFor(fromKm: number, toKm: number, spareKm = 2): number[] {
  const at = (km: number) => Math.floor((km * WAY.pxPerKm) / WAY.tileW);
  const first = Math.max(0, at(Math.min(fromKm, toKm) - spareKm));
  const last = Math.min(WAY.tiles - 1, at(Math.max(fromKm, toKm) + spareKm));
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/** Where a place stands on the painted map, per cent across and down. */
export function onMap(lat: number, lng: number, metres: number): { x: number; y: number } {
  return {
    x: ((lng + 2.57) / (2.57 - 1.62)) * 100,
    y: ((70 + ((52.15 - lat) / (52.15 - 51.33)) * 1760 - metres * 0.3) / 1900) * 100,
  };
}
