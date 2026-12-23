import type { Season } from "@/lib/markerPainting";

// Phones keep these for a week, so repainting means a new folder: v2, v3…
export type Paint = Season | "ink";
/** The whole Cotswold Way from the air. */
export const wayMap = (paint: Paint) => `/images/way/v1/map-${paint}.webp`;

/** The strip map's tiles: the road runs through each at the same place, so any one follows any other. */
export const STRIP_DIR = "/images/strip/v1";
export type TileKind = "here" | "there" | "path" | StopKind;
export type StopKind = "pub" | "cafe" | "water" | "toilets" | "shop" | "historic" | "wood" | "road" | "place" | "top";
export const stripTile = (kind: TileKind, paint: Paint) => `${STRIP_DIR}/${kind}-${paint}.webp`;

/** The things people plan a walk around, in the order they ask for them. */
export const SERVICES = { toilets: "toilets", water: "drinking water", cafe: "café", pub: "pub", shop: "shop" } as const;

/** Where a place stands on the painted map, per cent across and down. */
export function onMap(lat: number, lng: number, metres: number): { x: number; y: number } {
  return {
    x: ((lng + 2.57) / (2.57 - 1.62)) * 100,
    y: ((70 + ((52.15 - lat) / (52.15 - 51.33)) * 1760 - metres * 0.3) / 1900) * 100,
  };
}
