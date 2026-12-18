import { readPublicFile } from "@/lib/publicFile";
import type { Business } from "./types";
import { getDb, isFirestoreAvailable } from "@/lib/firebase";
import { readWithFallback } from "@/lib/firestoreRead";

export type { Business } from "./types";
export { getBusinessTypeEmoji } from "./types";

async function getBusinessesFromFirestore(): Promise<Business[]> {
  const db = getDb();
  const snapshot = await db.collection("businesses").get();
  return snapshot.docs.map((doc) => doc.data() as Business);
}

async function getBusinessesFromFile(): Promise<Business[]> {
  const data = await readPublicFile("data/businesses.json");
  return JSON.parse(data) as Business[];
}

export async function getBusinesses(): Promise<Business[]> {
  if (!isFirestoreAvailable()) return await getBusinessesFromFile();

  return readWithFallback(
    "businesses",
    "all",
    getBusinessesFromFirestore,
    getBusinessesFromFile
  );
}

export async function getBusinessById(id: string): Promise<Business | undefined> {
  const businesses = await getBusinesses();
  return businesses.find((b) => b.id === id);
}

export async function getBusinessesForMarker(markerId: string): Promise<Business[]> {
  const businesses = await getBusinesses();
  return businesses.filter((b) => b.markerIds.includes(markerId));
}
