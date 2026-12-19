"use client";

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
    <section aria-labelledby="emergency-heading" className="bg-surface-container rounded-md p-6 space-y-4 mx-4">
      <div className="flex items-center gap-2 text-error">
        <span aria-hidden="true"
          className="material-symbols-outlined"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          emergency
        </span>
        <h3 id="emergency-heading" className="font-bold text-sm">Emergency info</h3>
      </div>
      <div className="grid grid-cols-2 gap-4">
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
            <p className="font-mono text-sm font-bold text-tertiary">{"///"}{w3w}</p>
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
    </section>
  );
}
