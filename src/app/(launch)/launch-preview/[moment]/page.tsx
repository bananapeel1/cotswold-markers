import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { isProduction } from "@/lib/appEnv";
import PaintedSite from "@/components/launch/painted/PaintedSite";
import { PREVIEW_DAYS, type Moment } from "@/content/launch";

/**
 * Review pages for the new painted homepage at its three moments: now, 1 March and
 * the whole Way. The live home page is this one too.
 * Only on preview deployments and local runs; the live site 404s them.
 */
const LABELS: Record<Moment, string> = {
  before: "the new painted home page, before 1 March",
  first: "the new home page from 1 March 2027, when the first stretch opens",
  whole: "the new home page once the whole Way opens (no date set)",
};

export const metadata: Metadata = {
  title: "Launch site preview · TrailTap",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { maximumScale: 5, themeColor: "#fefaf2" };

export function generateStaticParams() {
  return Object.keys(PREVIEW_DAYS).map((moment) => ({ moment }));
}

export default async function LaunchPreview({ params }: { params: Promise<{ moment: string }> }) {
  const { moment } = await params;
  if (isProduction() || !(moment in PREVIEW_DAYS)) notFound();
  const m = moment as Moment;
  return <PaintedSite moment={m} day={PREVIEW_DAYS[m]} preview={{ label: LABELS[m] }} />;
}
