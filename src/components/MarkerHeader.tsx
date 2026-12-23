"use client";

import { useEffect, useState } from "react";
import { Marker } from "@/data/types";
import { patientFetch } from "@/lib/patientFetch";

export default function MarkerHeader({ marker, brief = false }: { marker: Marker; /** Leave the description to the story below */ brief?: boolean }) {
  const [scanCount, setScanCount] = useState<number | null>(null);

  useEffect(() => {
    patientFetch("/api/scan")
      .then((r) => r.json())
      .then((data) => {
        const count = data.counts?.[marker.id] || 0;
        setScanCount(count);
      })
      .catch(() => {});
  }, [marker.id]);

  return (
    <section className="mt-4 px-4">
      <div className="flex items-center gap-2 mb-1">
        <span aria-hidden="true"
          className="material-symbols-outlined text-primary text-sm"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          location_on
        </span>
        <span className="font-label text-xs font-bold uppercase tracking-widest text-secondary">
          Current Location
        </span>
      </div>
      <h2 className="text-4xl font-headline font-extrabold tracking-tight text-primary leading-none">
        {marker.name}
      </h2>
      {marker.subtitle && (
        <p className="mt-2 font-headline text-lg font-bold text-secondary">{marker.subtitle}</p>
      )}
      {!brief && marker.description && (
        <p className="mt-3 text-base leading-relaxed text-on-surface">{marker.description}</p>
      )}
      {scanCount !== null && scanCount > 0 && (
        <div className="flex items-center gap-1.5 mt-2 text-secondary">
          <span aria-hidden="true" className="material-symbols-outlined text-sm">group</span>
          <span className="text-xs">
            {scanCount} walker{scanCount !== 1 ? "s" : ""} scanned
          </span>
        </div>
      )}
    </section>
  );
}
