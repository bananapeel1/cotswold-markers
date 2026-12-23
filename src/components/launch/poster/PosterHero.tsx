"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TOUR } from "@/content/poster";
import { keepImage } from "@/lib/paintEngine";
import { byHand, calm, glideToId, openingLoaded, spend } from "./glide";
import { createWash, type Wash } from "./wash";

type Shape = "t" | "w";
const WIDE = "(min-aspect-ratio: 1/1)";
const url = (name: string) => `/launch/poster/${name}.webp`;
const shapeNow = (): Shape => (matchMedia(WIDE).matches ? "w" : "t");
/** Where the plate is, in per cent of the scene: the colour starts there. */
const PLATE: Record<Shape, [number, number]> = { t: [69, 63], w: [77.8, 72] };
const LAST = TOUR.parts.length;
/** If nobody presses anything, she taps the plate herself. */
const BY_HERSELF_MS = 7000;
/** The phone starts to grow while the colour is still spreading, so it is all one movement. */
const PHONE_MS = 240;
/** How long the opened page rests at its top, then at each part, before it moves on by itself. */
const FIRST_MS = 3200;
const REST_MS = 4200;
/** The page answers before its code has arrived: a tap that comes too soon is kept, shown, and carried out. */
const EARLY = `addEventListener("click",function f(e){if(window.poReady)return removeEventListener("click",f);var h=e.target.closest&&e.target.closest("#hero");if(h){window.poEarly=1;h.classList.add("po-early")}})`;

/** Everything the tap needs, two files at a time: the host refuses bursts. */
async function fetchTap(shape: Shape) {
  const names = [`${shape}-ink`, `${shape}-rain`, "marker-page"];
  const next = async (): Promise<void> => {
    const name = names.shift();
    if (!name) return;
    await keepImage(url(name)).catch(() => {});
    return next();
  };
  await Promise.all([next(), next()]);
}

/**
 * The opening. One tap anywhere: colour soaks out of the plate, and the phone in her hand
 * grows until you can read the page it opened. The page then shows its three best parts by
 * itself. Pressing one of their names goes to it; nobody has to.
 *
 * `step` is -1 before the tap, 0 when the page has opened, then 1 to 3 for its parts.
 */
export default function PosterHero({ foot }: { foot: string }) {
  const [step, setStep] = useState(-1);
  const tall = useRef<HTMLElement>(null);
  const painted = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  /** False once the visitor picks a part: then it stays where they put it. */
  const [playing, setPlaying] = useState(true);
  const wash = useRef<Wash | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tapped = useRef(false);
  const openedAt = useRef(0);

  /** Only ever happens once. `quick` is for somebody who is already scrolling. */
  const tap = useCallback(
    async (quick = false, unseen = false) => {
      const el = canvas.current;
      if (tapped.current || !el || !phone.current || !plate.current) return;
      tapped.current = true;
      openedAt.current = performance.now();
      const still = calm() || unseen;
      const shape = shapeNow();
      setStep(0);

      // The phone comes out of her hand
      if (!still) {
        const hand = plate.current.getBoundingClientRect();
        const box = phone.current.getBoundingClientRect();
        const dx = hand.left - (box.left + box.width / 2);
        const dy = hand.top + hand.height / 2 - (box.top + box.height / 2);
        phone.current.animate(
          [
            { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.09) rotate(10deg)` },
            { opacity: 1, transform: `translate(${dx}px,${dy - 14}px) scale(.13) rotate(9deg)`, offset: 0.14, easing: "cubic-bezier(.5,0,.12,1)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: quick ? 650 : 1150, delay: quick ? 0 : PHONE_MS, fill: "backwards" },
        );
      }
      try {
        const [a, b] = await Promise.all([keepImage(url(`${shape}-ink`)), keepImage(url(`${shape}-rain`))]);
        const show = () => {
          b.alt = "";
          painted.current?.replaceChildren(b);
        };
        const brush = still ? null : (wash.current ?? createWash(el));
        if (!brush) return show();
        el.classList.add("on");
        await brush.run(a, b, [PLATE[shape][0] / 100, PLATE[shape][1] / 100], 1500).catch(() => true);
        show();
        requestAnimationFrame(() => {
          el.classList.remove("on");
          brush.destroy();
          wash.current = null;
        });
      } catch {
        // a picture never came: the phone still shows the page
      }
    },
    [],
  );

  useEffect(() => {
    const T = tall.current!;
    // A scroll does the same as a tap, and that's all it does: the page it opens is still there when it ends
    const onScroll = () => {
      if (tapped.current || scrollY <= 24) return;
      const past = T.getBoundingClientRect().bottom < 0;
      const own = byHand();
      tap(true, past);
      if (!past && own) spend(0, () => {});
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const w = window as Window & { poReady?: boolean; poEarly?: number };
    w.poReady = true;
    T.classList.remove("po-early");
    if (w.poEarly) tap();

    // Get everything ready before it's asked for, down to the colour itself
    const early = setTimeout(async () => {
      const shape = shapeNow();
      await fetchTap(shape);
      openingLoaded();
      if (tapped.current || calm() || !canvas.current) return;
      const pair = await Promise.all([keepImage(url(`${shape}-ink`)), keepImage(url(`${shape}-rain`))]).catch(() => null);
      if (!pair || tapped.current || wash.current || !canvas.current) return;
      wash.current = createWash(canvas.current);
      wash.current?.load(pair[0], pair[1]);
    }, 300);
    let alone = 0;
    const touched = () => clearTimeout(alone);
    if (!calm()) alone = window.setTimeout(() => document.visibilityState === "visible" && tap(), BY_HERSELF_MS);
    for (const e of ["pointerdown", "keydown", "wheel"] as const) addEventListener(e, touched, { once: true, passive: true });

    // Turning the phone changes the picture's shape
    const turned = matchMedia(WIDE);
    const onTurn = () => {
      if (!tapped.current) return;
      canvas.current?.classList.remove("on");
      keepImage(url(`${shapeNow()}-rain`)).then((img) => painted.current?.replaceChildren(img), () => {});
    };
    turned.addEventListener("change", onTurn);
    return () => {
      removeEventListener("scroll", onScroll);
      clearTimeout(early);
      clearTimeout(alone);
      for (const e of ["pointerdown", "keydown", "wheel"] as const) removeEventListener(e, touched);
      turned.removeEventListener("change", onTurn);
    };
  }, [tap]);

  useEffect(() => {
    if (step < 0 || step >= LAST || !playing || calm()) return;
    const on = setTimeout(() => setStep(step + 1), step ? REST_MS : FIRST_MS);
    return () => clearTimeout(on);
  }, [step, playing]);

  const pick = (n: number) => {
    setPlaying(false);
    setStep(n);
  };
  const open = step >= 0;
  const part = step > 0 ? TOUR.parts[step - 1] : null;
  // The second half of a double tap isn't a wish to leave
  const onward = () => performance.now() - openedAt.current > 900 && glideToId("rain");
  const label = open ? "See it in the rain" : "Tap the plate";
  const at = part ? part.top / TOUR.h : 0;

  return (
    <section className={`po-hero${open ? " po-open" : ""}`} id="hero" ref={tall} aria-labelledby="h-hero" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      {/* Before it opens, a press anywhere counts, on the card as well: it can lie over part of the plate */}
      <div className="po-stage" onClick={open ? undefined : () => tap()}>
        <div className="po-scene">
          <picture>
            <source media={WIDE} srcSet={url("w-ink")} />
            <img src={url("t-ink")} alt="" fetchPriority="high" />
          </picture>
          <div className="po-painted" ref={painted} />
          <canvas ref={canvas} aria-hidden="true" />
          <picture>
            <source media={WIDE} srcSet={url("w-front")} />
            <img className="po-front" src={url("t-front")} alt="A walker holding a phone to the TrailTap plate on a wooden waymark post" fetchPriority="high" />
          </picture>
          <div className="po-plate" ref={plate} aria-hidden="true">
            <i />
          </div>
        </div>

        <div className="po-say">
          <h1 id="h-hero">This post knows something.</h1>
          <p>Tap it with your phone and it tells you what happened here, what&rsquo;s near and where to go next.</p>
        </div>

        <div className="po-phone" ref={phone} aria-hidden="true">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              style={{ transform: `translateY(${-at * 100}%)` }}
              src={TOUR.src}
              alt=""
              width={TOUR.w}
              height={TOUR.h}
              loading="lazy"
            />
          </div>
        </div>

        <div className="po-card">
          <p className="po-intro" hidden={open}>
            <b>{foot}</b> It&rsquo;s free, and there&rsquo;s no app.
          </p>
          {/* every part is laid out on top of the others, so the card is always the same size */}
          <div className="po-stack" hidden={!open} aria-hidden="true">
            {[{ name: "That\u2019s all it takes.", say: "This is the real page for Broadway Tower." }, ...TOUR.parts].map((p, i) => (
              <div key={p.name} className={step === i ? "now" : undefined}>
                <h2>{p.name}</h2>
                <p>{p.say}</p>
              </div>
            ))}
          </div>
          <p className="vh" role="status">
            {open && playing ? "The page for Broadway Tower has opened." : part ? part.say : ""}
          </p>
          {open && (
            <div className={`po-parts${playing ? "" : " po-picked"}`} role="group" aria-label="Parts of the page">
              {TOUR.parts.map((p, i) => (
                <button type="button" key={p.name} aria-pressed={step === i + 1} className={step > i + 1 ? "been" : undefined} onClick={() => pick(i + 1)}>
                  {p.name}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="po-btn po-main" onClick={open ? onward : undefined}>
            <span key={label}>{label}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
