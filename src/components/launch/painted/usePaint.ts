import { useCallback, useEffect, useRef } from "react";
import { createPaintEngine, keepImage, type Files, type PaintEngine } from "@/lib/paintEngine";

/**
 * Fetches every picture the page will colour, in reading order and two at a time
 * (the host refuses bursts), so the colour is there before anybody has scrolled to it.
 */
export function fetchAhead(pictures: Files[]) {
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const queue = pictures.flatMap((f) => [f.mask, f.colour, f.ink]);
  const next = async (): Promise<void> => {
    const src = queue.shift();
    if (!src) return;
    await keepImage(src).catch(() => {});
    return next();
  };
  next();
  next();
}

/**
 * Colour running out over an ink drawing, on a canvas laid over the picture.
 * prepare() fetches a picture and gets it ready to go, so that paint() starts at
 * once. paint() resolves once the colour starts to move, or false when this
 * browser can't do it (the caller then simply shows the finished picture).
 */
export function usePaint() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<PaintEngine | null>(null);
  const ready = useRef<{ files: Files; loaded: Promise<boolean> } | null>(null);

  const stop = useCallback(() => {
    engine.current?.destroy();
    engine.current = null;
    ready.current = null;
    canvas.current?.classList.remove("on");
  }, []);

  const prepare = useCallback(
    (files: Files, w: number, h: number): Promise<boolean> => {
      if (ready.current?.files === files) return ready.current.loaded;
      if (ready.current) stop(); // got ready for the other way of holding the phone
      const el = canvas.current;
      if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve(false);
      if (!engine.current) {
        el.width = w;
        el.height = h;
        engine.current = createPaintEngine(el, stop);
      }
      if (!engine.current) return Promise.resolve(false);
      for (const src of [files.ink, files.mask, files.colour]) keepImage(src).catch(() => {});
      const loaded = engine.current.show(files, "wait").then(
        () => true,
        () => {
          stop();
          return false;
        },
      );
      ready.current = { files, loaded };
      return loaded;
    },
    [stop],
  );

  const paint = useCallback(
    async (files: Files, w: number, h: number, pace = 1) => {
      if (!(await prepare(files, w, h)) || !engine.current) return false;
      ready.current = null;
      engine.current.start(pace);
      canvas.current?.classList.add("on");
      return true;
    },
    [prepare],
  );

  /** Resolves when the colour has finished running, however slow the phone. */
  const finished = useCallback(() => engine.current?.finished() ?? Promise.resolve(), []);
  const hurry = useCallback((to: number) => engine.current?.hurry(to), []);

  useEffect(() => stop, [stop]);
  return { canvas, prepare, paint, hurry, finished, stop };
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** How long the drawn hand takes to arrive and press; keep in step with pt-press in painted.css. */
export const PRESS_MS = 1050;
/** The drawn hand stays until the colour has spread a little, so the tap and the colour read as one thing. */
export const FIRST_COLOUR_MS = 320;
/** On the stories the colour starts under the hand as it arrives, so none of the time in view is lost. */
export const HAND_FIRST_MS = 60;
