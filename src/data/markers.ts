import { readPublicFile } from "@/lib/publicFile";
import type { Marker } from "./types";
import { getDb, isFirestoreAvailable } from "@/lib/firebase";
import { readWithFallback } from "@/lib/firestoreRead";

export type { Marker, FacilityType, EmergencyInfo } from "./types";
export { getFacilityEmoji, getFacilityLabel } from "./types";

async function getMarkersFromFirestore(): Promise<Marker[]> {
  const db = getDb();
  const snapshot = await db.collection("markers").get();
  return snapshot.docs.map((doc) => doc.data() as Marker);
}

async function getMarkersFromFile(): Promise<Marker[]> {
  const data = await readPublicFile("data/markers.json");
  return JSON.parse(data) as Marker[];
}

export async function getMarkers(): Promise<Marker[]> {
  if (!isFirestoreAvailable()) return await getMarkersFromFile();

  return readWithFallback(
    "markers",
    "all",
    getMarkersFromFirestore,
    getMarkersFromFile
  );
}

/** @deprecated No longer needed — reads are always fresh from Firestore */
export function invalidateMarkersCache() {}

export async function getMarkerById(
  idOrShortCode: string
): Promise<Marker | undefined> {
  const markers = await getMarkers();
  const normalized = idOrShortCode.toUpperCase();
  return markers.find(
    (m) =>
      m.id === idOrShortCode ||
      m.shortCode === normalized ||
      m.shortCode.toLowerCase() === idOrShortCode.toLowerCase()
  );
}

export async function getMarkerByShortCode(
  shortCode: string
): Promise<Marker | undefined> {
  const markers = await getMarkers();
  return markers.find(
    (m) => m.shortCode.toLowerCase() === shortCode.toLowerCase()
  );
}
