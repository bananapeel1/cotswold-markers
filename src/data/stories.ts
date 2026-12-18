import { readPublicFile } from "@/lib/publicFile";
import type { Story } from "./types";
import { getDb, isFirestoreAvailable } from "@/lib/firebase";
import { readWithFallback } from "@/lib/firestoreRead";

export type { Story } from "./types";
export { getCategoryEmoji } from "./types";

async function getStoriesFromFirestore(): Promise<Story[]> {
  const db = getDb();
  const snapshot = await db.collection("stories").get();
  return snapshot.docs.map((doc) => doc.data() as Story);
}

async function getStoriesFromFile(): Promise<Story[]> {
  const data = await readPublicFile("data/stories.json");
  return JSON.parse(data) as Story[];
}

export async function getStories(): Promise<Story[]> {
  if (!isFirestoreAvailable()) return await getStoriesFromFile();

  return readWithFallback(
    "stories",
    "all",
    getStoriesFromFirestore,
    getStoriesFromFile
  );
}

export async function getStoryById(id: string): Promise<Story | undefined> {
  const stories = await getStories();
  return stories.find((s) => s.id === id);
}

export async function getStoriesForMarker(markerId: string): Promise<Story[]> {
  const stories = await getStories();
  return stories.filter((s) => s.markerIds.includes(markerId));
}
