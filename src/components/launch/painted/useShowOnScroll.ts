import { useEffect, useRef, type RefObject } from "react";

/**
 * Plays `show` as the picture comes onto the screen, so people who
 * don't know they can tap see what a tap does. `prepare` runs well before that,
 * so there is nothing left to wait for. While the page moves, `hurry` is told how
 * far the colour should be by now: done by the time the picture reaches the
 * middle of the window, however fast somebody scrolls. If the page stands still
 * the colour takes its own time.
 * Never for people who asked for less motion.
 * Call the returned function when somebody taps first.
 */
export function useShowOnScroll(
  box: RefObject<HTMLElement | null>,
  /** `moving`: the page is being scrolled, so don't keep them waiting. */
  show: (moving: boolean) => Promise<void>,
  {
    dwell = 0,
    prepare,
    release,
    hurry,
  }: {
    /** Wait this long before the first play, unless the page starts to move. */
    dwell?: number;
    /** Called each time the picture comes near, so a tap never has to wait for a file. */
    prepare: () => unknown;
    /** Called when it is far away again. */
    release?: () => void;
    hurry: (to: number) => void;
  },
) {
  const done = useRef(false);
  const latest = useRef({ show, prepare, release, hurry });
  useEffect(() => {
    latest.current = { show, prepare, release, hurry };
  });

  useEffect(() => {
    const el = box.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    let queued = 0;
    let near = false;

    const look = (moved: boolean, waited = false) => {
      if (!near) return;
      const r = el.getBoundingClientRect();
      if (!done.current && r.top < innerHeight * 0.88 && r.bottom > innerHeight * 0.2) {
        if (moved || waited || !dwell) {
          done.current = true;
          latest.current.show(moved);
        } else if (!timer) {
          timer = window.setTimeout(() => {
            timer = 0;
            look(false, true);
          }, dwell);
        }
      }
      if (moved && done.current) {
        const off = Math.abs((r.top + r.height / 2) / innerHeight - 0.5);
        latest.current.hurry(1 - Math.max(0, off - 0.12) / 0.36);
      }
    };
    const onScroll = () => {
      if (queued || !near) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        look(scrollY > 8);
      });
    };
    const io = new IntersectionObserver(
      ([e]) => {
        near = e.isIntersecting;
        if (!near) return latest.current.release?.();
        latest.current.prepare();
        look(false);
      },
      { rootMargin: "900px 0px" },
    );
    io.observe(el);
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(queued);
      io.disconnect();
      removeEventListener("scroll", onScroll);
    };
  }, [box, dwell]);

  return () => void (done.current = true);
}
