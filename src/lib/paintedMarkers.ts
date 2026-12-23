/** Markers this phone has tapped, so their paintings open in colour. Kept in this browser only. */

const KEY = "trailtap-painted";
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
