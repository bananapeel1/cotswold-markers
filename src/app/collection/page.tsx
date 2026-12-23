import type { Metadata } from "next";
import TopNav from "@/components/TopNav";
import CollectionView from "@/components/CollectionView";
import { isProduction } from "@/lib/appEnv";
import { collectionMarkers } from "@/lib/collectionMarkers";

// One cached page for everyone. Which posts are coloured is read in the browser.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "TrailTap - Your painted Way",
  description: "The whole Cotswold Way in ink. Every TrailTap plate you tap brings its colour.",
};

export default async function CollectionPage() {
  return (
    <>
      <TopNav />
      <CollectionView markers={await collectionMarkers()} canPretend={!isProduction()} />
    </>
  );
}
