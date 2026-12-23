"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { CollectionMarker } from "@/components/CollectionView";
import { usePaintedTaps, type Pretend, type Tap } from "@/hooks/usePaintedTaps";
import { useUserScans } from "@/hooks/useUserScans";
import { SEASONS, seasonFor, type Season } from "@/lib/markerPainting";
import { SHEET, drawPrint, printDates } from "@/lib/finisherPrint";

const NAMES: Record<Season, string> = { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter", snow: "Snow" };
const never = () => () => {};
const button = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const field = "mt-1 block min-h-12 w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3 text-base text-on-surface focus-visible:outline-2 focus-visible:outline-primary";

/** The finished map with the walker's name, dates and own pictures, to keep, print or send. */
export default function FinisherPrint({ markers, canPretend = false }: { markers: CollectionMarker[]; canPretend?: boolean }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const [pretend, setPretend] = useState<Pretend>("");
  const taps = usePaintedTaps(markers, pretend);
  const { displayName } = useUserScans();
  const [typed, setTyped] = useState<string | null>(null);
  const name = (typed ?? displayName).trim();
  const [chosen, setChosen] = useState<Season | null>(null);
  const [sheet, setSheet] = useState<{ url: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const count = markers.filter((m) => taps.has(m.id)).length;
  const done = count === markers.length && count > 0;

  const plan = useMemo(() => {
    if (!done) return null;
    const mine = markers.map((m) => ({ m, tap: taps.get(m.id)! }));
    const last = mine.map(({ tap }) => tap.at).filter(Boolean).sort().at(-1);
    // Early taps were kept without a date: those take the season they finished in
    const seasonOf = (tap: Tap): Season => (tap.at ?? last ? seasonFor(new Date((tap.at ?? last)!), tap.code) : "summer");
    return {
      posts: mine.map(({ m, tap }) => ({ code: m.code, x: m.x, y: m.y, season: seasonOf(tap) })),
      dates: printDates(mine.map(({ tap }) => tap.at)),
      season: seasonOf({}),
    };
  }, [done, markers, taps]);
  const season = chosen ?? plan?.season ?? "summer";

  useEffect(() => {
    if (!plan) return;
    let live = true;
    let url = "";
    // Wait for a pause in the typing
    const t = setTimeout(() => {
      drawPrint({ posts: plan.posts, dates: plan.dates, name, season })
        .then((blob) => {
          if (!live) return;
          url = URL.createObjectURL(blob);
          setFailed(false);
          setSheet({ url, file: new File([blob], "my-cotswold-way.jpg", { type: "image/jpeg" }) });
        })
        .catch(() => live && setFailed(true));
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
      if (url) setTimeout(() => URL.revokeObjectURL(url), 5000);
    };
  }, [plan, name, season, attempt]);

  const canShare = inBrowser && !!sheet && !!navigator.canShare?.({ files: [sheet.file] });

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-24 pt-24 print:max-w-none print:p-0">
      <div className="print:hidden">
        <h1 className="font-headline text-4xl font-extrabold leading-none tracking-tight text-primary text-balance">{done ? "Your finished map" : "A map to finish"}</h1>
        <p role="status" className="mt-3 text-base leading-relaxed text-on-surface-variant text-pretty">
          {done
            ? "Your whole walk on one sheet, framed by your own pictures, each in the season you tapped it. It prints well up to A3."
            : `Colour in all ${markers.length} posts and this becomes a print with your name, your dates and your own pictures around it.${inBrowser ? ` You have ${count} so far.` : ""}`}
        </p>
        {canPretend && (
          <label className="mt-4 flex min-h-11 w-fit items-center gap-3 rounded-md border border-dashed border-outline-variant px-3 text-sm text-secondary">
            <input type="checkbox" className="size-5 accent-primary" checked={pretend === "all"} onChange={(e) => setPretend(e.target.checked ? "all" : "")} />
            Only on test sites: pretend I have finished
          </label>
        )}
        {!done && (
          <Link href="/collection" className={`${button} mt-5 bg-primary text-on-primary hover:bg-primary-container`}>See your painted Way</Link>
        )}
        {done && (
          <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_11rem]">
            <label className="text-sm font-bold text-on-surface">
              Name on the print
              <input type="text" maxLength={40} autoComplete="name" value={typed ?? displayName} onChange={(e) => setTyped(e.target.value)} className={`${field} font-normal`} />
            </label>
            <label className="text-sm font-bold text-on-surface">
              Season of the map
              <select value={season} onChange={(e) => setChosen(e.target.value as Season)} className={`${field} font-normal`}>
                {SEASONS.map((s) => <option key={s} value={s}>{NAMES[s]}</option>)}
              </select>
            </label>
          </div>
        )}
        {done && sheet && (
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className={`${button} bg-primary text-on-primary hover:bg-primary-container`}>Print, or save as PDF</button>
            <a href={sheet.url} download={sheet.file.name} className={`${button} border border-outline-variant text-primary hover:bg-surface-container`}>
              <span aria-hidden="true" className="material-symbols-outlined text-xl">download</span>Save the picture
            </a>
            {canShare && (
              <button type="button" onClick={() => navigator.share({ files: [sheet.file] }).catch(() => {})} className={`${button} border border-outline-variant text-primary hover:bg-surface-container`}>
                <span aria-hidden="true" className="material-symbols-outlined text-xl">share</span>Share
              </button>
            )}
          </div>
        )}
        {failed && (
          <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 text-base text-error">
            <p>Your map didn&apos;t load.</p>
            <button type="button" onClick={() => { setFailed(false); setAttempt(attempt + 1); }} className={`${button} border border-outline-variant text-primary hover:bg-surface-container`}>Try again</button>
          </div>
        )}
      </div>
      {done && (
        <div className="finisher-sheet mt-6 bg-surface-container-low shadow-ambient print:mt-0 print:shadow-none" style={{ aspectRatio: `${SHEET.w} / ${SHEET.h}` }}>
          {sheet ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={sheet.url} alt={`Print of the whole Cotswold Way in watercolour${name && `, made out to ${name}`}, framed by ${markers.length} small paintings`} className="h-full w-full" />
          ) : (
            <p className="grid h-full place-items-center text-base text-secondary print:hidden">{failed ? "" : "Painting your map…"}</p>
          )}
        </div>
      )}
    </main>
  );
}
