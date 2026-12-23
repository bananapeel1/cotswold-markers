import { getMarkers } from "@/data/markers";
import type { CollectionMarker } from "@/components/CollectionView";
import { onPaintedMap } from "@/lib/legWalk";
import { paintingView } from "@/lib/markerPainting";

/** Every post that has a painting, from Chipping Campden to Bath. */
export async function collectionMarkers(): Promise<CollectionMarker[]> {
  return (await getMarkers())
    .filter((m) => paintingView(m.shortCode))
    .sort((a, b) => a.trailMile - b.trailMile)
    .map((m) => ({ id: m.id, code: m.shortCode.toUpperCase(), name: m.name, segment: m.segment, ...onPaintedMap(m) }));
}
