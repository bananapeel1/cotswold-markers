"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { glideToId } from "./glide";

/**
 * The host puts its visit-counting notice in the bottom corner, over our buttons.
 * While it is there, any card it would cover sits just above it.
 */
function clearOfNotice() {
  const look = () => {
    const box = document.querySelector("spacefast-privacy")?.getBoundingClientRect();
    const low = box && box.height && box.top > innerHeight / 2 ? box : null;
    for (const card of document.querySelectorAll<HTMLElement>(".po-hero .po-card, .po-bar")) {
      card.classList.remove("po-lifted"); // measured where it would normally be
      const { left, right } = card.getBoundingClientRect();
      const under = low && low.left < right && low.right > left;
      card.classList.toggle("po-lifted", !!under);
      card.style.setProperty("--lift", under ? `${Math.ceil(innerHeight - low.top)}px` : "0px");
    }
  };
  const seen = new MutationObserver(look);
  seen.observe(document.body, { childList: true });
  addEventListener("resize", look);
  look();
  return () => {
    seen.disconnect();
    removeEventListener("resize", look);
  };
}

/** Always at the top, so nobody loses their way. It gets its paper background once the page moves. */
export default function TopBar({ cta, ctaFull }: { cta: string; ctaFull: string }) {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const look = () => setSolid(scrollY > 12);
    // Every link to a part of this page moves the same way, wherever it is
    const go = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = (e.target as Element).closest?.('.po a[href^="#"]')?.getAttribute("href")?.slice(1);
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      history.pushState(null, "", `#${id}`);
      glideToId(id);
    };
    look();
    addEventListener("scroll", look, { passive: true });
    document.addEventListener("click", go);
    return () => {
      removeEventListener("scroll", look);
      document.removeEventListener("click", go);
    };
  }, []);
  useEffect(clearOfNotice, []);
  return (
    <header className={`po-top${solid ? " solid" : ""}`}>
      <div>
        <a className="po-brand" href="#hero" aria-label="TrailTap, back to the top">
          <span className="po-mark" aria-hidden="true" />
          TrailTap
        </a>
        <nav aria-label="Main">
          <a className="po-go po-more" href="#walk">
            The walk
          </a>
          <a className="po-go po-more" href="#film">
            The film
          </a>
          <a className="po-go po-more" href="#how">
            How to tap
          </a>
          <Link className="po-go po-more" href="/partners">
            For businesses
          </Link>
          <a className="po-go po-tell" href="#paper" aria-label={ctaFull}>
            {cta}
          </a>
        </nav>
      </div>
    </header>
  );
}
