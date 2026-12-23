import type { WalkMemory } from "@/lib/legTiming";

/** The last tap, pace and direction, kept in this browser only. */

const KEY = "trailtap-walk";
const EMPTY: WalkMemory = {};
const listeners = new Set<() => void>();
let raw: string | null = null;
let parsed: WalkMemory = EMPTY;

export function readWalk(): WalkMemory {
  try {
    const now = localStorage.getItem(KEY);
    if (now !== raw) {
      raw = now;
      const value: unknown = now ? JSON.parse(now) : null;
      parsed = value && typeof value === "object" ? (value as WalkMemory) : EMPTY;
    }
  } catch {
    parsed = EMPTY; // storage blocked or damaged: carry on without it
  }
  return parsed;
}

export const emptyWalk = () => EMPTY;

export function writeWalk(memory: WalkMemory) {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    return;
  }
  listeners.forEach((l) => l());
}

export function subscribeWalk(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
