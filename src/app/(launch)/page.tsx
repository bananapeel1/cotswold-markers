import type { Metadata, Viewport } from "next";
import PaintedSite from "@/components/launch/painted/PaintedSite";
import { momentOn, ukDate } from "@/content/launch";

// Rebuilt every hour, so the site switches to its 1 March and whole-Way versions
// within an hour of midnight UK time, and the week counts stay right.
export const revalidate = 3600;

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://trailtap.uk";
const title = "TrailTap · Tap a plate on the Cotswold Way, see what's near";
const description =
  "Plates on the waymark posts of the Cotswold Way. Tap or scan one for the nearest water, food and toilets, how far it is to the next village, and the story of where you're standing. The first 20, from Chipping Campden, go up on 1 March 2027; the rest of the Way to Bath follows later in the year.";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: {
    title: "Tap a plate on the Cotswold Way, see what's near",
    description:
      "Small plates on the waymark posts show the nearest water, food and toilets, the way ahead, and the story of the spot. The first go up at Chipping Campden on 1 March 2027; the rest of the Way to Bath follows later in the year.",
    url: "/",
    siteName: "TrailTap",
    locale: "en_GB",
    type: "website",
  },
};

// The root layout caps zoom for the map pages; this is a reading page, so allow it
export const viewport: Viewport = {
  maximumScale: 5,
  themeColor: "#fefaf2",
};

export default function HomePage() {
  const day = ukDate();
  return <PaintedSite moment={momentOn(day)} day={day} />;
}
