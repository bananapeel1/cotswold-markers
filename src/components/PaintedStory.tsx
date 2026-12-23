"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { Story } from "@/data/types";
import { createPaintEngine, type PaintEngine } from "@/lib/paintEngine";
import { isPainted, rememberPainted } from "@/lib/paintedMarkers";
import { storyFiles, type StoryPainting } from "@/lib/storyPaintings";

const never = () => () => {};
const fromTap = () => {
  const source = new URLSearchParams(window.location.search).get("source");
  return source === "nfc" || source === "qr";
};

/**
 * What happened at this post, painted. The scene waits in ink; a tap of the
 * plate brings the day back in colour. The other stories here follow, folded.
 */
export default function PaintedStory({
  markerId, story, painting, others, preview = false,
}: {
  markerId: string;
  story: Pick<Story, "title" | "body" | "attribution">;
  painting: StoryPainting;
  others: Pick<Story, "id" | "title" | "summary">[];
  preview?: boolean;
}) {
  const tapped = useSyncExternalStore(never, fromTap, () => false);
  const known = useSyncExternalStore(never, () => preview || isPainted(markerId), () => false);
  const [asked, setAsked] = useState(0);
  const [state, setState] = useState<"ink" | "painted" | "failed">("ink");
  const [plain, setPlain] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<PaintEngine | null>(null);
  const { ink, mask, colour } = storyFiles(painting);

  useEffect(() => {
    if (!canvas.current) return;
    const made = createPaintEngine(canvas.current, () => setPlain(true));
    engine.current = made;
    return () => {
      made?.destroy();
      engine.current = null;
    };
  }, []);

  const wanted = asked > 0 || tapped || known;
  // Known already: open in colour. A tap or a press always gets the show.
  const atOnce = known && !tapped && !asked;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const paint = async () => {
      if (engine.current) await engine.current.show({ ink, mask, colour }, atOnce ? "at-once" : "flood");
      else setPlain(true);
      if (!live) return;
      setState("painted");
      if (tapped && !preview) rememberPainted(markerId);
    };
    paint().catch(() => live && setState("failed"));
    return () => {
      live = false;
    };
  }, [wanted, asked, atOnce, tapped, preview, markerId, ink, mask, colour]);

  const painted = state === "painted";
  const picture = "absolute inset-0 h-full w-full";
  return (
    <section aria-labelledby="painted-story" className="mx-4 overflow-hidden rounded-md bg-surface-container-lowest shadow-ambient">
      <div className="relative aspect-[3/2] w-full overflow-hidden bg-surface">
        {/* A little larger than its frame, so the torn edge of the paper stays outside */}
        <div className="absolute inset-0 scale-[1.08]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ink} alt={painting.alt} width={1200} height={800} fetchPriority="high" className={`${picture} text-transparent`} />
          {plain && painted && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={colour} alt="" onError={() => setState("failed")} className={picture} />
          )}
          <canvas ref={canvas} width={1200} height={800} aria-hidden="true" className={`${picture} ${painted && !plain ? "" : "invisible"}`} />
        </div>
        {(state === "failed" || !wanted) && (
          <button
            type="button"
            onClick={() => {
              setState("ink");
              setAsked((n) => n + 1);
            }}
            className="absolute bottom-3 right-3 min-h-11 rounded-full bg-primary px-4 text-xs font-bold text-on-primary shadow-ambient hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {state === "failed" ? "Try again" : "See it in colour"}
          </button>
        )}
      </div>

      <div className="p-5">
        <p className="text-sm font-bold text-secondary">{painting.when}</p>
        <h3 id="painted-story" className="mt-1 font-headline text-2xl font-extrabold leading-tight text-primary">{story.title}</h3>
        {story.body.split(/\n\n+/).map((p) => (
          <p key={p} className="mt-3 text-base leading-relaxed text-on-surface">{p}</p>
        ))}
        <p className="mt-4 text-xs leading-relaxed text-secondary">
          {painting.note}{story.attribution && ` ${story.attribution}`}
        </p>
        <p role="status" className="sr-only">{painted ? "The picture is in colour." : state === "failed" ? "The colour didn't load." : ""}</p>
      </div>

      {others.length > 0 && (
        <details className="group border-t border-outline-variant/30 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
            {others.length === 1 ? "One more story here" : `${others.length} more stories here`}
            <span aria-hidden="true" className="material-symbols-outlined transition-transform group-open:rotate-180">expand_more</span>
          </summary>
          <ul className="space-y-5 px-5 pb-5 pt-1">
            {others.map((o) => (
              <li key={o.id}>
                <Link prefetch={false} href={`/story/${o.id}`} className="group/story block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                  <span className="block font-headline text-base font-bold leading-snug group-hover/story:underline">{o.title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-secondary">{o.summary}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
