import type { Metadata, Viewport } from "next";
import { getMarkers } from "@/data/markers";
import { getStories } from "@/data/stories";
import { getPOIs } from "@/data/pois";
import { getImageCredit } from "@/data/imageCredits";
import { PILOT_PLATES, heightAt, kmToMiles } from "@/content/pilot";
import { OPENS, ukDate } from "@/content/launch";
import PilotSite, { type PilotStop } from "@/components/pilot/PilotSite";

// Content changes in the admin show here within five minutes; the date line flips on 1 March
export const revalidate = 300;

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://trailtap.uk";
const title = "The TrailTap pilot · 20 plates on the first 25 miles of the Cotswold Way";
const description =
  "Every plate of the TrailTap pilot, Chipping Campden to Cleeve Common, from 1 March 2027: where each one stands, and the page a walker opens when they tap it.";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title,
  description,
  alternates: { canonical: "/pilot" },
  openGraph: { title, description, url: "/pilot", siteName: "TrailTap", locale: "en_GB", type: "website" },
};

// A reading page: allow zoom
export const viewport: Viewport = { maximumScale: 5, themeColor: "#f8f4ea" };

const FOOD = new Set(["pub", "cafe"]);

export default async function PilotPage() {
  const [markers, stories, pois] = await Promise.all([getMarkers(), getStories(), getPOIs()]);
  const byId = new Map(markers.map((m) => [m.id, m]));

  const stops: PilotStop[] = [];
  for (const [i, p] of PILOT_PLATES.entries()) {
    const m = byId.get(p.markerId);
    if (!m) continue;
    const near = pois.filter((x) => x.nearestMarkerIds?.includes(m.id));
    const next = PILOT_PLATES[i + 1];
    const credit = m.imageUrl ? await getImageCredit(m.shortCode) : null;
    stops.push({
      plate: p.plate,
      id: m.id,
      code: m.shortCode,
      kind: p.kind,
      name: m.name,
      subtitle: m.subtitle,
      description: m.description,
      imageUrl: m.imageUrl || null,
      credit: credit ? { by: credit.photographer, licence: credit.license, source: credit.source } : null,
      lat: m.latitude,
      lng: m.longitude,
      km: p.km,
      mile: kmToMiles(p.km),
      height: heightAt(p.km),
      grid: m.emergencyInfo?.gridReference || "",
      protects: p.protects ?? null,
      toNext: next ? kmToMiles(next.km - p.km) : null,
      near: {
        food: near.filter((x) => FOOD.has(x.type)).length,
        water: near.filter((x) => x.type === "water").length,
        toilets: near.filter((x) => x.type === "toilets").length,
        shops: near.filter((x) => x.type === "shop").length,
      },
      stories: stories
        .filter((s) => s.markerIds?.includes(m.id))
        .map((s) => ({ id: s.id, title: s.title, category: s.category })),
      look: (m.seasonalNotes ?? []).slice(0, 3),
    });
  }

  const day = ukDate();
  return <PilotSite stops={stops} live={day >= OPENS.firstStretch} />;
}
