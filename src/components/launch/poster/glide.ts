/**
 * Everything that moves the page, or moves with it.
 *
 * The rules: the visitor's own scrolling is never held, sped up or snapped; pictures
 * follow the scroll the whole way instead of waiting and then jumping; whatever we start
 * can be interrupted at any moment, and carries its speed into whatever comes next.
 */
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let frame = 0;
let speed = 0; // px per ms, handed on when one glide takes over from another
let stopped = 0;

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  stopped = performance.now();
  removeEventListener("wheel", stop);
  removeEventListener("touchmove", stop);
  removeEventListener("keydown", stopOnKey);
}
const stopOnKey = (e: KeyboardEvent) => /^(Arrow|Page|Home|End)/.test(e.key) && stop();

/** Move the page to a height: sets off gently, stops gently, and lets go the moment the visitor scrolls. */
export function glideTo(top: number, ms = 900) {
  const moving = frame || performance.now() - stopped < 80 ? speed : 0;
  stop();
  const from = scrollY;
  const to = Math.max(0, Math.min(Math.round(top), document.documentElement.scrollHeight - innerHeight));
  if (calm() || from === to) return scrollTo({ top: to, behavior: "instant" });
  addEventListener("wheel", stop, { passive: true });
  addEventListener("touchmove", stop, { passive: true });
  addEventListener("keydown", stopOnKey);
  // From a standstill, a small push: the answer to a press has to show at once
  const v = moving || (0.8 * (to - from)) / ms;
  const start = performance.now();
  let put = from;
  let last = start;
  const step = (now: number) => {
    if (Math.abs(scrollY - put) > 4) return stop(); // somebody else moved it: a scrollbar, a search
    const k = Math.min(1, Math.max(0, (now - start) / ms));
    // from here to there, starting at the speed we already had and ending at none
    const y = from + (to - from) * k * k * (3 - 2 * k) + v * ms * k * (1 - k) * (1 - k);
    if (now > last) speed = (y - put) / (now - last);
    last = now;
    put = y;
    scrollTo({ top: y, behavior: "instant" });
    if (k < 1) return void (frame = requestAnimationFrame(step));
    speed = 0;
    stop();
  };
  frame = requestAnimationFrame(step);
}

/**
 * Go to a section. Near ones glide. Far ones would whip every picture past, so the page
 * dips to blank paper, moves, and eases up into place.
 */
export function glideToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const goal = () => (id === "hero" ? 0 : el.getBoundingClientRect().top + scrollY - 56);
  const far = goal() - scrollY;
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
  if (calm() || Math.abs(far) < innerHeight * 1.6) return glideTo(goal(), 1000);
  stop();
  const veil = document.createElement("div");
  veil.className = "po-veil";
  document.querySelector(".po")?.append(veil);
  veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, easing: "ease-out", fill: "forwards" }).onfinish = () => {
    scrollTo({ top: Math.max(0, goal() - Math.sign(far) * 110), behavior: "instant" });
    speed = 0;
    // one frame for the scenes to catch up while nobody can see them
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        glideTo(goal(), 650);
        veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-out", fill: "forwards" }).onfinish = () => veil.remove();
      }),
    );
  };
}

/** Between two stops: always moving with the scroll, but slower near each stop so there's time to read. */
export const lean = (u: number) => 0.4 * u + 0.6 * u * u * (3 - 2 * u);

/** Room after the last stop before the scene lets go. */
const REST = 0.4;

/**
 * Ties a pinned scene to the scroll. `draw` gets how far along it is, from 0 to `stops`,
 * smoothed a little so a mouse wheel's clicks don't show. The smoothing is measured in
 * time, so it feels the same on every screen.
 */
export function follow(tall: HTMLElement, stage: HTMLElement, stops: number, draw: (t: number, still: boolean) => void) {
  const SOFT = 70; // ms
  let t = -1;
  let last = 0;
  let queued = 0;
  const look = (now: number) => {
    queued = 0;
    const room = tall.offsetHeight - stage.offsetHeight;
    const want = Math.max(0, Math.min(stops, (-tall.getBoundingClientRect().top / room) * (stops + REST)));
    const dt = last ? Math.min(50, now - last) : 16;
    const jump = t < 0 || calm() || Math.abs(want - t) > 2.5;
    t = jump ? want : t + (want - t) * (1 - Math.exp(-dt / SOFT));
    const still = Math.abs(want - t) < 0.0015;
    if (still) t = want;
    last = still ? 0 : now;
    draw(t, still);
    if (!still) queued = requestAnimationFrame(look);
  };
  const ask = () => (queued ||= requestAnimationFrame(look));
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  ask();
  return {
    /** The page height at which stop `n` sits. */
    topOf: (n: number) => tall.getBoundingClientRect().top + scrollY + ((tall.offsetHeight - stage.offsetHeight) * n) / (stops + REST),
    end() {
      cancelAnimationFrame(queued);
      removeEventListener("scroll", ask);
      removeEventListener("resize", ask);
    },
  };
}
