/**
 * Saves marker pages to the phone, so they open without signal. The service
 * worker (public/sw.js) looks in this cache when the network fails.
 */

import { SKIES, paintingFiles, paintingView, seasonFor } from "@/lib/markerPainting";
import { STRIP_DIR } from "@/lib/way";

const SAVED_CACHE = "trailtap-saved-v1"; // same name in public/sw.js

const pageUrl = (shortCode: string) => `${window.location.origin}/m/${shortCode.toUpperCase()}`;

/** Recent rain near a marker: saved too, and dropped by the card once it is two days old. */
export const groundUrl = (markerId: string) => `/api/ground?markerId=${encodeURIComponent(markerId)}`;

export const canSave = () => "caches" in window && "serviceWorker" in navigator;

/** Everything of ours a page or stylesheet needs in order to work. */
export function assetsIn(text: string): string[] {
  return [...new Set(text.match(/\/_next\/static\/[\w\-./~%[\]()@]+?\.(?:js|css|woff2)(?:\?[\w=&.-]+)?/g) ?? [])];
}

/** Our own pictures shown on a page. Nice to have: a missing one doesn't fail the save. */
export function picturesIn(html: string): string[] {
  return [...new Set([...html.matchAll(/<img[^>]+src="(\/[^/"][^"]*)"/g)].map((m) => m[1].replaceAll("&amp;", "&")))];
}

// The host refuses bursts, so only a few downloads run at once
const MOST = 4;
let running = 0;
const waiting: (() => void)[] = [];

async function get(url: string): Promise<Response> {
  if (running >= MOST) await new Promise<void>((go) => waiting.push(go));
  else running++;
  let res: Response;
  try {
    res = await fetch(url);
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2000));
      res = await fetch(url);
    }
  } finally {
    const go = waiting.shift();
    if (go) go();
    else running--;
  }
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res;
}

export async function saveMarkers(markers: { id: string; shortCode: string }[]): Promise<void> {
  const cache = await caches.open(SAVED_CACHE);
  const kept = new Set<string>();
  const put = async (url: string, res: Response) => {
    const full = new URL(url, window.location.origin).href;
    await cache.put(full, res);
    kept.add(full);
  };

  const needed = new Set<string>();
  const pictures = new Set<string>();
  const pages = await Promise.all(
    markers.map(async ({ shortCode: code }) => {
      const res = await get(pageUrl(code));
      const html = await res.clone().text();
      assetsIn(html).forEach((a) => needed.add(a));
      picturesIn(html).forEach((p) => pictures.add(p));
      return { url: pageUrl(code), res };
    })
  );

  await Promise.all(
    [...needed].map(async (url) => {
      const res = await get(url);
      if (/\.css(\?|$)/.test(url)) {
        const css = await res.clone().text();
        const fonts = [...css.matchAll(/url\(["']?([^"')]+\.woff2)/g)].map((m) => new URL(m[1], new URL(url, window.location.origin)).href);
        await Promise.all(fonts.map(async (f) => put(f, await get(f))));
      }
      await put(url, res);
    })
  );

  // The icon font comes from Google. Without it icons show as words, so keep a copy too.
  const icons = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href^="https://fonts.googleapis.com/"]')];
  // The paintings' ink is on the page already; their colour is fetched by script.
  const season = seasonFor(new Date());
  const paintings = markers
    .filter(({ shortCode }) => paintingView(shortCode))
    .flatMap(({ shortCode }) => Object.values(paintingFiles(shortCode, season)));
  [...pictures].filter((p) => p.startsWith(`${STRIP_DIR}/`)).forEach((p) => pictures.add(p.replace("-ink.webp", `-${season}.webp`)));
  [...paintings, ...(paintings.length ? Object.values(SKIES) : [])].forEach((p) => pictures.add(p));

  const extras = [
    ...icons.map(async ({ href }) => {
      const res = await get(href);
      const css = await res.clone().text();
      await put(href, res);
      await Promise.all([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(async (m) => put(m[1], await get(m[1]))));
    }),
    ...[...pictures, ...markers.map(({ id }) => groundUrl(id))].map(async (p) => put(p, await get(p))),
  ];
  await Promise.allSettled(extras);

  // Pages last: a page is only there once what it needs is there.
  await Promise.all(pages.map(({ url, res }) => put(url, res)));

  // Drop what earlier saves left behind, so this never grows.
  await Promise.all((await cache.keys()).filter((r) => !kept.has(r.url)).map((r) => cache.delete(r)));
}

export async function areSaved(shortCodes: string[]): Promise<boolean> {
  if (!canSave() || !(await caches.has(SAVED_CACHE))) return false;
  const cache = await caches.open(SAVED_CACHE);
  const found = await Promise.all(shortCodes.map((c) => cache.match(pageUrl(c), { ignoreVary: true })));
  return found.every(Boolean);
}
