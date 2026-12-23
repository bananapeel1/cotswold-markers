import { useMemo, useSyncExternalStore } from "react";
import { useUserScans } from "@/hooks/useUserScans";
import { noneTapped, subscribeTapped, tappedHere } from "@/lib/paintedMarkers";

export interface Tap { at?: string; code?: number }

/** Ways to try the collection on test sites without walking 102 miles. */
export const PRETEND = { "": "What I have tapped", first: "The first 12", some: "Every third post", all: "All of them" };
export type Pretend = keyof typeof PRETEND;
const PICK = { first: (i: number) => i < 12, some: (i: number) => i % 3 === 0, all: () => true };

/** Every post they have coloured in, on this phone or in their account, and when. */
export function usePaintedTaps(markers: { id: string }[], pretend: Pretend = ""): Map<string, Tap> {
  const here = useSyncExternalStore(subscribeTapped, tappedHere, noneTapped);
  const { scans, signedIn } = useUserScans();
  return useMemo(() => {
    const all = new Map<string, Tap>();
    if (pretend) {
      // Walked in stages, from April to December
      markers.forEach((m, i) => PICK[pretend](i) && all.set(m.id, { at: new Date(Date.UTC(2026, 3, 4 + Math.floor(i / 7) * 32, 9 + (i % 7))).toISOString() }));
      return all;
    }
    for (const [id, at] of Object.entries(here)) all.set(id, { at: at || undefined });
    if (signedIn) for (const s of scans) if (!all.get(s.markerId)?.at) all.set(s.markerId, { at: s.timestamp, code: s.weather?.code });
    return all;
  }, [pretend, markers, here, scans, signedIn]);
}
