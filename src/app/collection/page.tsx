import type { Metadata } from "next";
import { getMarkers } from "@/data/markers";
import TopNav from "@/components/TopNav";
import CollectionView, { type CollectionMarker } from "@/components/CollectionView";
import { isProduction } from "@/lib/appEnv";
import { paintingView } from "@/lib/markerPainting";
import { onPaintedMap } from "@/lib/legWalk";

// One cached page for everyone. Which posts are coloured is read in the browser.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "TrailTap - Your painted Way",
  description: "The whole Cotswold Way in ink. Every TrailTap plate you tap brings its colour.",
};

export default async function CollectionPage() {
  const markers: CollectionMarker[] = (await getMarkers())
    .filter((m) => paintingView(m.shortCode))
    .sort((a, b) => a.trailMile - b.trailMile)
    .map((m) => ({
      id: m.id, code: m.shortCode.toUpperCase(), name: m.name, segment: m.segment,
      ...onPaintedMap(m),
    }));

  return (
    <>
      <TopNav />
      <CollectionView markers={markers} canPretend={!isProduction()} />
    </>
  );
}
