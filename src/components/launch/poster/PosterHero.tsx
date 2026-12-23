"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FLYING, TOUR } from "@/content/poster";
import { keepImage } from "@/lib/paintEngine";
import { calm, follow, glideTo, glideToId, lean } from "./glide";
import { createWash, type Wash } from "./wash";

type Shape = "t" | "w";
const WIDE = "(min-aspect-ratio: 1/1)";
const url = (name: string) => `/launch/poster/${name}.webp`;
const shapeNow = (): Shape => (matchMedia(WIDE).matches ? "w" : "t");
const bitsOf = (shape: Shape) => FLYING[shape === "w" ? "wide" : "tall"];
/** Where the plate is, in per cent of the scene: the colour and the pictures start there. */
const PLATE: Record<Shape, [number, number]> = { t: [69, 63], w: [77.8, 72] };
const LAST = TOUR.parts.length;
/** If nobody presses anything, she taps the plate herself. */
const BY_HERSELF_MS = 7000;
/** The phone starts to grow while the colour is still spreading, so it is all one movement. */
const PHONE_MS = 240;
const TOPS = [0, ...TOUR.parts.map((p) => p.top / TOUR.h)];

/** Everything the tap needs, two files at a time: the host refuses bursts. */
async function fetchTap(shape: Shape) {
  const names = [`${shape}-ink`, `${shape}-rain`, "marker-page", ...new Set(bitsOf(shape).map((b) => b[0]))];
  const next = async (): Promise<void> => {
    const name = names.shift();
    if (!name) return;
    await keepImage(url(name)).catch(() => {});
    return next();
  };
  await Promise.all([next(), next()]);
}

/**
 * The opening. One tap: colour soaks out of the plate, and the phone in her hand
 * grows until you can read the page it opened. Scrolling, or the one green button,
 * then goes through that page part by part. The button never moves.
 *
 * `step` is -1 before the tap, 0 when the page has opened, then 1 to 6 for its parts.
 */
export default function PosterHero({ foot }: { foot: string }) {
  const [step, setStep] = useState(-1);
  const tall = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const painted = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const shot = useRef<HTMLImageElement>(null);
  const wash = useRef<Wash | null>(null);
  const scene = useRef<ReturnType<typeof follow> | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tapped = useRef(false);

  const fly = useCallback((shape: Shape, moving: boolean) => {
    const box = sky.current;
    if (!box) return;
    box.replaceChildren();
    const { width, height } = box.getBoundingClientRect();
    bitsOf(shape).forEach(([name, x, y, w], n) => {
      const img = new Image();
      img.alt = "";
      img.className = "po-bit";
      img.src = url(name);
      img.style.cssText = `left:${x}%;top:${y}%;width:${w}%;opacity:1`;
      box.append(img);
      if (!moving) return;
      const dx = ((PLATE[shape][0] - x - w / 2) / 100) * width;
      const dy = ((PLATE[shape][1] - y) / 100) * height;
      const tilt = n % 2 ? 1 : -1;
      // a little past the mark, then back to it
      img.animate([{ transform: `translate(${dx}px,${dy}px) scale(.05) rotate(${40 * tilt}deg)` }, { transform: "none" }], {
        duration: 1000,
        delay: 40 + n * 60,
        easing: "cubic-bezier(.2,1.18,.4,1)",
        fill: "backwards",
      }).onfinish = () =>
        img.animate([{ transform: "none" }, { transform: `translate(${7 * tilt}px,-10px) rotate(${2.5 * tilt}deg)` }, { transform: "none" }], {
          duration: 4200 + n * 500,
          iterations: Infinity,
          easing: "ease-in-out",
        });
    });
  }, []);

  /** Only ever happens once. `quick` is for somebody who is already scrolling. */
  const tap = useCallback(
    async (quick = false, unseen = false) => {
      const el = canvas.current;
      if (tapped.current || !el || !phone.current || !plate.current) return;
      tapped.current = true;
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
        fly(shape, !still);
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
    [fly],
  );

  useEffect(() => {
    const T = tall.current!, G = stage.current!, P = shot.current!;
    let shown = 0;
    scene.current = follow(T, G, LAST, (t) => {
      if (scrollY > 40 && t > 0.05) tap(true, T.getBoundingClientRect().bottom < 0);
      if (!tapped.current) return;
      const i = Math.min(LAST - 1, Math.floor(t));
      const at = TOPS[i] + (TOPS[i + 1] - TOPS[i]) * lean(t - i);
      const long = P.offsetHeight;
      P.style.transform = `translate3d(0,${-Math.min(at * long, long - P.parentElement!.clientHeight)}px,0)`;
      const now = Math.round(t);
      if (now !== shown) setStep((shown = now));
    });

    // Get everything ready before it's asked for, down to the colour itself
    const early = setTimeout(async () => {
      const shape = shapeNow();
      await fetchTap(shape);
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
      fly(shapeNow(), false);
      keepImage(url(`${shapeNow()}-rain`)).then((img) => painted.current?.replaceChildren(img), () => {});
    };
    turned.addEventListener("change", onTurn);
    return () => {
      scene.current?.end();
      clearTimeout(early);
      clearTimeout(alone);
      for (const e of ["pointerdown", "keydown", "wheel"] as const) removeEventListener(e, touched);
      turned.removeEventListener("change", onTurn);
    };
  }, [fly, tap]);

  const goTo = (n: number) => scene.current && glideTo(scene.current.topOf(n), 850 + 120 * Math.min(4, Math.abs(n - step)));
  const press = () => {
    if (step < 0) tap();
    else if (step < LAST) goTo(step + 1);
    else glideToId("rain");
  };

  const open = step >= 0;
  const part = step > 0 ? TOUR.parts[step - 1] : null;
  const label = !open ? "Tap the plate" : step === 0 ? "Show me around" : step < LAST ? `Next: ${TOUR.parts[step].name}` : "Now try it in the rain";

  return (
    <section className={`po-hero${open ? " po-open" : ""}`} id="hero" ref={tall} aria-labelledby="h-hero">
      <div className="po-stage" ref={stage}>
        {/* The whole picture can be pressed; keyboards and screen readers use the green button */}
        <div className="po-scene" onClick={press}>
          <picture>
            <source media={WIDE} srcSet={url("w-ink")} />
            { }
            <img src={url("t-ink")} alt="" fetchPriority="high" />
          </picture>
          <div className="po-painted" ref={painted} />
          <canvas ref={canvas} aria-hidden="true" />
          <div className="po-sky" ref={sky} aria-hidden="true" />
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
              ref={shot}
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
            {[{ name: "That\u2019s all it takes.", say: "This is the real page for Broadway Tower. It opens by itself." }, ...TOUR.parts].map((p, i) => (
              <div key={p.name} className={step === i ? "now" : undefined}>
                <h2>{p.name}</h2>
                <p>{p.say}</p>
              </div>
            ))}
          </div>
          <p className="vh" role="status">
            {step === 0 ? "The page for Broadway Tower has opened." : part ? `${part.name}. ${part.say}` : ""}
          </p>
          {open && (
            <div className="po-way" aria-hidden="true">
              <i style={{ transform: `scaleX(${step / LAST})` }} />
            </div>
          )}
          <button type="button" className="po-btn po-main" onClick={press}>
            <span key={label}>{label}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
