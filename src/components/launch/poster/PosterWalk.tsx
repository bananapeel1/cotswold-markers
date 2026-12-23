"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { WALK, WALK_WIDTH } from "@/content/poster";
import { keepImage } from "@/lib/paintEngine";
import { afterOpening, follow, glideTo, glideToId, lean } from "./glide";

const url = (name: string) => `/launch/poster/${name}.webp`;
const TILES = [0, 1, 2, 3];
const LAST = WALK.length;

/**
 * The first stretch as one long painting. Scrolling down the page walks her along it,
 * with a pause at every post; the green button goes to the next one.
 * `stop` is 0 before she sets off, then 1 to 11.
 */
export default function PosterWalk() {
  const [stop, setStop] = useState(0);
  const [playing, setPlaying] = useState(false);
  const tall = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const land = useRef<HTMLDivElement>(null);
  const me = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const scene = useRef<ReturnType<typeof follow> | null>(null);

  const hush = () => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(false);
  };

  // The painting comes when the walk is two screens away, two files at a time, left to right
  useEffect(() => {
    const el = tall.current;
    if (!el) return;
    const io = new IntersectionObserver(
      async (seen) => {
        if (!seen.some((e) => e.isIntersecting)) return;
        io.disconnect();
        await afterOpening();
        const tiles = [...el.querySelectorAll<HTMLElement>("[data-art]")];
        const next = async (): Promise<void> => {
          const tile = tiles.shift();
          if (!tile) return;
          await keepImage(url(tile.dataset.art!)).then(
            (img) => {
              img.alt = "";
              tile.replaceChildren(img);
            },
            () => {},
          );
          return next();
        };
        next();
        next();
      },
      { rootMargin: "200% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const T = tall.current!, G = stage.current!, L = land.current!, M = me.current!;
    const strips = [...L.querySelectorAll<HTMLElement>(".po-t")];
    let far = 0, x = -1, shown = 0, pose = -1;

    scene.current = follow(T, G, LAST, (t, still) => {
      const high = G.clientHeight, wide = L.clientWidth, home = M.offsetLeft;
      const postX = (i: number) => (WALK[i].x / WALK_WIDTH) * wide - high * 0.125; // just short of the post
      const i = Math.min(LAST - 1, Math.floor(t));
      const a = i ? postX(i - 1) : home;
      const was = x;
      x = a + (postX(i) - a) * lean(t - i);

      const camera = Math.max(0, Math.min(x - home, wide - G.clientWidth));
      L.style.transform = `translate3d(${-camera}px,0,0)`;
      M.style.setProperty("--go", `${x - camera - home}px`);
      if (was >= 0 && Math.abs(x - was) > 0.2) M.style.setProperty("--f", x > was ? "1" : "-1");
      // One picture for every bit of ground a foot covers, so her feet don't slide. Stopped, she stands.
      let next = Math.floor(x / (high * 0.022)) % 8;
      if (still) next = next < 4 ? 1 : 5;
      if (next !== pose) M.style.setProperty("--s", String((pose = next)));
      far = Math.max(far, t >= LAST - 0.02 ? wide + 150 : t > 0.02 ? x + high * 0.22 : 0);
      strips.forEach((s, n) => s.style.setProperty("--e", `${far - (n * wide) / 4}px`));

      // the story changes as she reaches the post, not halfway there
      const now = Math.floor(t + 0.35);
      if (now !== shown) {
        shown = now;
        setStop(now);
        audio.current?.pause();
        audio.current = null;
        setPlaying(false);
      }
    });
    return () => {
      scene.current?.end();
      audio.current?.pause();
    };
  }, []);

  /** She walks there: the further it is, the longer it takes. */
  const goTo = (n: number) => {
    const G = stage.current, L = land.current;
    if (!scene.current || !G || !L) return;
    const x = (i: number) => (i ? (WALK[i - 1].x / WALK_WIDTH) * L.clientWidth : G.clientHeight * 0.42);
    glideTo(scene.current.topOf(n), Math.max(1300, Math.min(2400, Math.abs(x(n) - x(stop)) / (G.clientHeight * 0.00029))));
  };

  function listen() {
    if (audio.current) return hush();
    const a = new Audio(WALK[stop - 1].audio);
    audio.current = a;
    a.onended = hush;
    setPlaying(true);
    a.play().catch(hush);
  }

  /** A press anywhere on the painting walks her on: on a phone the first post is still out of sight. */
  const onward = (e: MouseEvent) => {
    if (stop < LAST && !(e.target as Element).closest(".po-stop,.po-pass,.po-bar")) goTo(stop + 1);
  };

  const here = stop ? WALK[stop - 1] : null;
  return (
    <section className={`po-walk${stop ? " po-going" : ""}`} id="walk" ref={tall} aria-labelledby="h-walk">
      <div className="po-stage" ref={stage} onClick={onward}>
        <div className="po-land" ref={land} aria-hidden="true">
          {TILES.map((i) => (
            <div className="po-t" key={i} style={{ left: `${i * 25}%` }}>
              <div className="po-i" data-art={`walk-ink${i}`} />
              <div className="po-c" data-art={`walk${i}`} />
            </div>
          ))}
          {WALK.map((w, i) => (
            <div key={w.where} className={`po-stop${stop === i + 1 ? " near" : ""}`} style={{ left: `${(w.x / WALK_WIDTH) * 100}%` }} onClick={() => goTo(i + 1)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url("i-postlet")} alt="" loading="lazy" draggable={false} />
            </div>
          ))}
        </div>
        <div className="po-me" ref={me} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url("steps")} alt="" loading="lazy" />
        </div>

        <div className="po-intro">
          <h2 id="h-walk">Now walk the first stretch.</h2>
          <p>Eleven stories between Chipping Campden and Cleeve Hill. Scroll down, or press the green button, and she sets off.</p>
        </div>

        <div className={`po-pass${here ? " up" : ""}`}>
          <div className="po-stack" aria-hidden="true">
            {WALK.map((w, i) => (
              <div key={w.where} className={stop === i + 1 ? "now" : undefined}>
                <span>{w.where}</span>
                <h3>{w.title}</h3>
                <p>{w.text}</p>
              </div>
            ))}
          </div>
          <p className="vh" role="status">
            {here ? `${here.where}. ${here.title}. ${here.text}` : ""}
          </p>
          <button type="button" className="po-listen" onClick={listen} tabIndex={here ? 0 : -1} aria-label={here ? `${playing ? "Stop" : "Listen to"} ${here.title}` : "Listen"}>
            <i className={playing ? "stop" : undefined} aria-hidden="true" />
            {playing ? "Stop" : "Listen"}
          </button>
        </div>

        <div className="po-bar">
          <div className="po-way" aria-hidden="true">
            <i style={{ transform: `scaleX(${stop / LAST})` }} />
          </div>
          <button type="button" className="po-btn po-plain" onClick={() => goTo(stop - 1)} disabled={!stop}>
            Back
          </button>
          <button type="button" className="po-btn po-main" onClick={() => (stop < LAST ? goTo(stop + 1) : glideToId("film"))}>
            <span key={stop}>{stop === 0 ? "Start walking" : stop < LAST ? `Next: ${WALK[stop].where}` : "On to the film"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
