"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MARKER_PAGE } from "@/content/painted";

/**
 * The real Broadway Tower page in a phone. Tap a line and the phone goes to that
 * part. It moves once by itself when it comes into view, so people see that it does.
 */
export default function MarkerTour({ children }: { children: ReactNode }) {
  const [at, setAt] = useState(-1);
  const phone = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = phone.current;
    if (!el) return;
    let timer = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting) timer = window.setTimeout(() => setAt((n) => (n < 0 ? 0 : n)), 1400);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, []);

  const top = at < 0 ? 0 : MARKER_PAGE.parts[at].top;
  return (
    <div className="wrap p-tour">
      <div className="p-tour-h">{children}</div>
      <div className="p-phone" ref={phone} style={{ "--top": top / MARKER_PAGE.h, "--shape": `${MARKER_PAGE.w} / ${MARKER_PAGE.h}` } as CSSProperties}>
        <div className="p-screen">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={MARKER_PAGE.src}
            alt="The TrailTap page for Broadway Tower on a phone"
            width={MARKER_PAGE.w * 2}
            height={MARKER_PAGE.h * 2}
            loading="lazy"
          />
        </div>
      </div>
      <ul className="p-parts">
        {MARKER_PAGE.parts.map((p, i) => (
          <li key={p.name}>
            <button type="button" aria-pressed={at === i} onClick={() => setAt(i)}>
              <span className="dot" aria-hidden="true" />
              <b>{p.name}</b>
              <span className="say">{p.say}</span>
            </button>
          </li>
        ))}
      </ul>
      {/* on phones the line for the part on show sits under the names */}
      <p className="p-said" aria-live="polite">
        {MARKER_PAGE.parts[Math.max(0, at)].say}
      </p>
    </div>
  );
}
