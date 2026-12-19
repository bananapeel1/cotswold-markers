// Built on first visit, then cached and rebuilt at most every 5 minutes.
// Marker edits in /admin call revalidateTag, which refreshes it at once.
// Nothing here reads the query string: ?source and ?from are read in the
// browser (ScanTracker, PilotPlateLine), so one cached copy serves all.
export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

import { notFound } from "next/navigation";
import { getMarkerById } from "@/data/markers";
import MarkerPageView from "@/components/MarkerPageView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ markerId: string }>;
}) {
  const { markerId } = await params;
  const marker = await getMarkerById(markerId);
  if (!marker) return { title: "Marker Not Found" };
  return {
    title: `TrailTap - ${marker.name}`,
    description: marker.description,
  };
}

export default async function MarkerPage({
  params,
}: {
  params: Promise<{ markerId: string }>;
}) {
  const { markerId } = await params;
  const marker = await getMarkerById(markerId);
  if (!marker) notFound();

  return <MarkerPageView marker={marker} />;
}
