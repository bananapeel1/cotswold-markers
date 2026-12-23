"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HERO, STORIES } from "@/content/painted";
import TapHand from "./TapHand";
import { fetchAhead, usePaint, wait, FIRST_COLOUR_MS, PRESS_MS } from "./usePaint";
import { useShowOnScroll } from "./useShowOnScroll";

type Step = "ink" | "wall" | "garden";

/** The upright drawing is for phones held upright; everything else gets the wide one. Keep in step with painted.css. */
const TALL = "(max-width: 700px) and (orientation: portrait)";

const CAPTION: Record<Step, string> = {
  ink: "An evening in Broadway. Tap the plate on the post and see what happens.",
  wall: "Behind a wall like this one, in 1885, a painter stood in a garden waiting for the light.",
  garden:
    "John Singer Sargent got a few minutes of it each evening. So he came back, evening after evening, and finished the next year.",
};

/** The first tap: a drawn wall takes colour, then opens onto the garden behind it. */
export default function PaintedHero() {
  const [step, setStep] = useState<Step>("ink");
  const [busy, setBusy] = useState(false);
  const [pressing, setPressing] = useState(false);
  const [shown, setShown] = useState(false); // the page tapped it, not the visitor
  const stage = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  const running = useRef(false); // the colour is on its way, so another tap changes nothing
  const [tapAt, setTapAt] = useState(0);
  const { canvas, prepare, paint, hurry, finished, stop } = usePaint();

  const getReady = useCallback(() => {
    if (running.current) return;
    const set = matchMedia(TALL).matches ? HERO.tall : HERO.wide;
    prepare(set.wall, set.wall.w, set.wall.h);
  }, [prepare]);

  /** `byHand`: the drawn hand did it, so it stays until the colour shows. A real tap gets its answer at once. */
  const play = useCallback(async (byHand: boolean) => {
    const mine = ++run.current;
    running.current = true;
    const set = matchMedia(TALL).matches ? HERO.tall : HERO.wide;
    setBusy(true);
    const moving = await paint(set.wall, set.wall.w, set.wall.h, 1.7);
    if (mine !== run.current) return;
    if (moving && byHand) await wait(FIRST_COLOUR_MS);
    if (mine !== run.current) return;
    setPressing(false);
    setStep("wall");
    if (moving) await finished();
    await wait(moving ? 700 : 3000);
    if (mine !== run.current) return;
    if (moving) await paint(set.garden, set.garden.w, set.garden.h, 1.4);
    if (mine !== run.current) return;
    setStep("garden");
    if (moving) await finished();
    if (mine !== run.current) return;
    stop();
    running.current = false;
    setBusy(false);
    getReady(); // so "Now you try it" answers at once too
  }, [paint, finished, stop, getReady]);

  // If nobody taps, the drawn hand does it: after a moment, or as soon as the page starts to scroll.
  const tapped = useShowOnScroll(
    stage,
    async (moving) => {
      setShown(true);
      setBusy(true);
      setPressing(true);
      const mine = ++run.current;
      await wait(moving ? 200 : PRESS_MS);
      if (mine === run.current) await play(true); // unless a real finger got there first
    },
    {
      dwell: 2200,
      prepare: getReady,
      hurry,
    },
  );
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const set = matchMedia(TALL).matches ? HERO.tall : HERO.wide;
    fetchAhead([set.wall, STORIES[0].picture, set.garden, ...STORIES.slice(1).map((s) => s.picture)]);
  }, []);
  useEffect(() => () => void run.current++, []);

  const again = () => {
    setShown(false);
    setStep("ink");
  };

  const picture = (which: "ink" | "wall" | "garden", eager = false) => {
    const f = (s: typeof HERO.wide) => (which === "ink" ? s.wall.ink : s[which].colour);
    return (
      <picture className={`layer ${which}`} key={which}>
        <source media={TALL} srcSet={f(HERO.tall)} width={860} height={1127} />
        <img
          src={f(HERO.wide)}
          alt={which === "ink" ? HERO.wide.wall.alt : ""}
          width={1600}
          height={815}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
        />
      </picture>
    );
  };

  return (
    <div className={`p-hero at-${step}${busy ? " busy" : ""}`}>
      <div className="p-stage" ref={stage}>
        {picture("ink", true)}
        {step !== "ink" && picture("wall")}
        {step !== "ink" && picture("garden")}
        <canvas ref={canvas} aria-hidden="true" />
        {tapAt > 0 && (
          <span className="p-tap p-tapped" key={tapAt} aria-hidden="true">
            <span className="p-burst" />
          </span>
        )}
        {step === "ink" && (
          <button
            type="button"
            className="p-tap"
            onClick={() => {
              if (running.current) return;
              tapped();
              setShown(false);
              setPressing(false);
              setTapAt((n) => n + 1);
              play(false);
            }}
          >
            <span className="ring" aria-hidden="true" />
            <span className="say">Tap here</span>
            {(!busy || pressing) && <TapHand key={pressing ? "press" : "hint"} how={pressing ? "press" : "hint"} />}
          </button>
        )}
      </div>
      <p className="p-caption" aria-live="polite">
        {CAPTION[step]}
      </p>
      <p className="p-again">
        {step === "garden" && !busy && (
          <button type="button" className="p-replay" onClick={again}>
            {shown ? "Now you try it" : "See it again"}
          </button>
        )}
      </p>
    </div>
  );
}
