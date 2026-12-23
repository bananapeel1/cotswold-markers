/**
 * The host answers 429 to a burst of requests, and a page has plenty to ask
 * for. So a page's own requests queue here, a few at a time once the page
 * itself has loaded, and a refused one is asked again a little later.
 */

const MOST = 3;
const WAITS = [1000, 2500, 5000];
let running = 0;
const waiting: (() => void)[] = [];

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const pageLoaded = () =>
  typeof document === "undefined" || document.readyState === "complete"
    ? undefined
    : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true }));

/** fetch, asked again when the host refuses it. A 429 never reached our code, so a POST is safe to repeat. */
async function persist(url: string, init?: RequestInit): Promise<Response> {
  for (const wait of WAITS) {
    const res = await fetch(url, init);
    if (res.status !== 429) return res;
    await pause(wait + Math.random() * 500);
  }
  return fetch(url, init);
}

/** For what a page loads by itself. `now` skips the queue: a walker's scan shouldn't wait behind anything. */
export async function patientFetch(url: string, init?: RequestInit, { now = false } = {}): Promise<Response> {
  if (now) return persist(url, init);
  await pageLoaded();
  if (running >= MOST) await new Promise<void>((go) => waiting.push(go));
  else running++;
  try {
    return await persist(url, init);
  } finally {
    const go = waiting.shift();
    if (go) go();
    else running--;
  }
}
