/** Markers this phone has tapped, so their paintings open in colour. Kept in this browser only. */

const KEY = "trailtap-painted";
const TIMES = "trailtap-scan-times"; // and when, by marker id
const TAPPED = "trailtap-scanned"; // useUserScans writes it for walkers without an account

function read(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return []; // storage blocked or damaged: carry on without it
  }
}

export const isPainted = (markerId: string) => read(KEY).includes(markerId) || read(TAPPED).includes(markerId);

export function rememberPainted(markerId: string) {
  const ids = read(KEY);
  if (ids.includes(markerId)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids, markerId]));
  } catch {
    // it opens in ink next time
  }
}

// ── All of them, for the collection ──

export type TappedHere = Record<string, string>;
const NONE: TappedHere = {};
let raw = "";
let known: TappedHere = NONE;

/** Marker id to the time of its tap; "" when only the painting was remembered, not the time. */
export function tappedHere(): TappedHere {
  try {
    const now = [KEY, TAPPED, TIMES].map((k) => localStorage.getItem(k)).join("\n");
    if (now !== raw) {
      raw = now;
      let times: Record<string, unknown> = {};
      try {
        times = JSON.parse(localStorage.getItem(TIMES) ?? "{}") ?? {};
      } catch {
        // damaged: the taps still count, without their dates
      }
      const when = (id: string) => {
        const t = times[id];
        return typeof t === "string" && !Number.isNaN(Date.parse(t)) ? t : "";
      };
      known = Object.fromEntries([...read(KEY), ...read(TAPPED)].map((id) => [id, when(id)]));
    }
  } catch {
    known = NONE;
  }
  return known;
}
export const noneTapped = () => NONE;
export function subscribeTapped(listener: () => void) {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}
