"use client";

import { useEffect, useRef } from "react";
import { EmergencyInfo } from "@/data/types";

export default function EmergencyBanner({ info }: { info: EmergencyInfo }) {
  const w3w = info.what3words?.trim();
  const text = [
    `OS Grid Ref: ${info.gridReference}`,
    w3w ? `What3Words: ///${w3w}` : "",
    info.nearestRoad ? `Nearest road: ${info.nearestRoad}` : "",
  ]
    .filter(Boolean)
    .join(", ");

  // Folded by default; the "Emergency" link near the top of the page (href="#emergency") opens it
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const open = () => {
      if (!ref.current) return;
      ref.current.open = true;
      ref.current.scrollIntoView({ block: "start" });
    };
    if (location.hash === "#emergency") open();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href="#emergency"]');
      if (a) { e.preventDefault(); history.replaceState(null, "", "#emergency"); open(); }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  function shareLocation() {
    if (navigator.share) {
      navigator.share({
        title: "My Trail Location",
        text: `I'm at ${text}`,
        ...(w3w ? { url: `https://what3words.com/${w3w}` } : {}),
      });
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      alert("Location copied to clipboard");
    }
  }

  return (
    <details
      id="emergency"
      ref={ref}
      className="group bg-surface-container rounded-md mx-4 scroll-mt-20 [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex items-center gap-2 p-5 cursor-pointer list-none rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        <span aria-hidden="true"
          className="material-symbols-outlined text-error"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          emergency
        </span>
        <h3 id="emergency-heading" className="font-bold text-sm text-error">Emergency info</h3>
        <span className="ml-auto font-mono text-xs font-bold text-on-surface-variant">{info.gridReference}</span>
        <span aria-hidden="true" className="material-symbols-outlined text-on-surface-variant transition-transform group-open:rotate-180">
          expand_more
        </span>
      </summary>
      <div className="px-6 pb-6 space-y-4">
      <div className="grid grid-cols-2 gap-4 [&>div]:min-w-0">
        <div className="space-y-1">
          <p className="font-label text-[10px] font-bold text-secondary uppercase tracking-widest">
            OS Grid Ref
          </p>
          <p className="font-mono text-sm font-bold">{info.gridReference}</p>
        </div>
        {w3w && (
          <div className="space-y-1">
            <p className="font-label text-[10px] font-bold text-secondary uppercase tracking-widest">
              What3Words
            </p>
            <p className="font-mono text-sm font-bold text-tertiary break-all">{"///"}{w3w}</p>
          </div>
        )}
      </div>
      {(info.nearestRoad || info.nearestPhone || info.mountainRescue) && (
        <dl className="space-y-2 text-sm">
          {info.nearestRoad && (
            <div>
              <dt className="font-label text-[10px] font-bold text-secondary uppercase tracking-widest">Nearest road</dt>
              <dd>{info.nearestRoad}</dd>
            </div>
          )}
          {info.nearestPhone && (
            <div>
              <dt className="font-label text-[10px] font-bold text-secondary uppercase tracking-widest">Signal</dt>
              <dd>{info.nearestPhone}</dd>
            </div>
          )}
          {info.mountainRescue && (
            <div>
              <dt className="font-label text-[10px] font-bold text-secondary uppercase tracking-widest">Rescue</dt>
              <dd>{info.mountainRescue}</dd>
            </div>
          )}
        </dl>
      )}
      <div className="flex gap-3">
        <a
          href="tel:999"
          aria-label="Call 999"
          className="flex-1 bg-error text-on-error py-4 rounded-full font-bold flex items-center justify-center gap-3 active:scale-95 transition-transform"
        >
          <span aria-hidden="true" className="material-symbols-outlined">call</span>
          999
        </a>
        <button
          onClick={shareLocation}
          className="flex-1 bg-surface-container-high text-on-surface py-4 rounded-full font-bold flex items-center justify-center gap-3 active:scale-95 transition-transform"
        >
          <span aria-hidden="true" className="material-symbols-outlined">share_location</span>
          Share Location
        </button>
      </div>
      </div>
    </details>
  );
}
