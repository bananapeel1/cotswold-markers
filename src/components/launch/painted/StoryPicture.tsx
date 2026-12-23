"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import type { Picture } from "@/content/painted";
import TapHand from "./TapHand";
import { usePaint, wait, FIRST_COLOUR_MS, HAND_FIRST_MS } from "./usePaint";
import { useShowOnScroll } from "./useShowOnScroll";

/**
 * One story: an ink drawing and a question. Tap it and the colour and the answer
 * come together. Scroll to it and a drawn hand taps it for you.
 */
export default function StoryPicture({
  where,
  question,
  answer,
  picture,
}: {
  where: string;
  question: string;
  answer: string;
  picture: Picture;
}) {
  const id = useId();
  const box = useRef<HTMLButtonElement>(null);
  const run = useRef(0);
  const running = useRef(false);
  const [taps, setTaps] = useState(0);
  const [open, setOpen] = useState(false);
  const [coloured, setColoured] = useState(false);
  const [hand, setHand] = useState(false);
  const { canvas, prepare, paint, hurry, finished, stop } = usePaint();

  const getReady = () => {
    if (!running.current) prepare(picture, picture.w, picture.h);
  };

  /** `byHand`: the drawn hand did it, so it stays until the colour shows. A real tap gets its answer at once. */
  const colour = async (byHand: boolean) => {
    const mine = ++run.current;
    running.current = true;
    const moving = await paint(picture, picture.w, picture.h, byHand ? 1.5 : 1.8);
    if (mine !== run.current) return;
    if (moving && byHand) await wait(FIRST_COLOUR_MS);
    if (mine !== run.current) return;
    setHand(false);
    setOpen(true);
    if (moving) await finished();
    if (mine !== run.current) return;
    setColoured(true);
    // let the finished picture draw underneath before the canvas goes
    await wait(300);
    if (mine !== run.current) return;
    stop();
    running.current = false;
    getReady();
  };
  useEffect(() => () => void run.current++, []);

  const tap = () => {
    setTaps((n) => n + 1);
    tapped();
    if (!running.current) colour(false);
  };

  const tapped = useShowOnScroll(
    box,
    async () => {
      setHand(true);
      await wait(HAND_FIRST_MS);
      if (!running.current) await colour(true);
    },
    { prepare: getReady, release: () => void (running.current || stop()), hurry },
  );

  return (
    <article className={`p-story${open ? " open" : ""}`}>
      <button
        type="button"
        className="p-pic"
        ref={box}
        onClick={tap}
        aria-expanded={open}
        aria-controls={`${id}-a`}
        aria-label={`${where}: ${question} ${open ? "Colour it again" : "Show the answer"}`}
        style={{ aspectRatio: `${picture.w} / ${picture.h}`, "--r": picture.w / picture.h } as CSSProperties}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coloured ? picture.colour : picture.ink} alt="" width={picture.w} height={picture.h} loading="lazy" />
        <canvas ref={canvas} aria-hidden="true" />
        {!open && (
          <span className="p-spot" style={{ left: `${picture.plate.x}%`, top: `${picture.plate.y}%` }}>
            <span className="ring" />
            {hand && <TapHand how="press" />}
          </span>
        )}
        {taps > 0 && (
          <span className="p-spot" key={taps} style={{ left: `${picture.plate.x}%`, top: `${picture.plate.y}%` }}>
            <span className="p-burst" />
          </span>
        )}
      </button>
      <p className="where">{where}</p>
      <h3>{question}</h3>
      <div className="p-answer">
        <p className="ans" id={`${id}-a`}>
          {answer}
        </p>
        <p className="find" aria-hidden="true">
          Tap the picture to find out
        </p>
      </div>
    </article>
  );
}
