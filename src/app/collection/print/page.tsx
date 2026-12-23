import type { Metadata } from "next";
import TopNav from "@/components/TopNav";
import FinisherPrint from "@/components/FinisherPrint";
import { isProduction } from "@/lib/appEnv";
import { collectionMarkers } from "@/lib/collectionMarkers";

// One cached page for everyone. What is tapped is read, and the print drawn, in the browser.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "TrailTap - Your finished map",
  description: "Tap every TrailTap post on the Cotswold Way and print the whole walk in watercolour, with your name and dates.",
};

export default async function PrintPage() {
  return (
    <>
      <div className="print:hidden"><TopNav /></div>
      <FinisherPrint markers={await collectionMarkers()} canPretend={!isProduction()} />
    </>
  );
}
