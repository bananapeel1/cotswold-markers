"use client";

import { useEffect, useRef, useState } from "react";
import AudioPlayer from "@/components/AudioPlayer";
import { ReadMore, StorySources, StoryText, StoryTitle } from "@/components/StoryExtras";
import type { Story } from "@/data/types";
import { createPaintEngine, type PaintEngine } from "@/lib/paintEngine";
import { storyFiles, type StoryPainting } from "@/lib/storyPaintings";

/**
 * A story with its scene painted: it opens in ink, and the colour runs in by
 * itself.
 */
export default function PaintedStory({
  story, painting,
}: {
  story: Pick<Story, "title" | "body" | "more" | "attribution" | "audioUrl">;
  painting: StoryPainting;
}) {
  const [tries, setTries] = useState(0);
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

  useEffect(() => {
    let live = true;
    const paint = async () => {
      if (engine.current) await engine.current.show({ ink, mask, colour }, "flood");
      else setPlain(true);
      if (live) setState("painted");
    };
    paint().catch(() => live && setState("failed"));
    return () => {
      live = false;
    };
  }, [tries, ink, mask, colour]);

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
        {state === "failed" && (
          <button
            type="button"
            onClick={() => {
              setState("ink");
              setTries((n) => n + 1);
            }}
            className="absolute bottom-3 right-3 min-h-11 rounded-full bg-primary px-4 text-xs font-bold text-on-primary shadow-ambient hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try the colour again
          </button>
        )}
      </div>

      <div className="p-5">
        <p className="text-sm font-bold text-secondary">{painting.when}</p>
        <StoryTitle id="painted-story">{story.title}</StoryTitle>
        {story.audioUrl && (
          <div className="mt-4">
            <AudioPlayer storyTitle={story.title} audioUrl={story.audioUrl} />
          </div>
        )}
        <StoryText body={story.body} />
        <p className="mt-4 text-xs leading-relaxed text-secondary">{painting.note}</p>
        <p role="status" className="sr-only">{painted ? "The picture is in colour." : state === "failed" ? "The colour didn't load." : ""}</p>
      </div>

      <ReadMore text={story.more} />
      <StorySources text={story.attribution} />
    </section>
  );
}
