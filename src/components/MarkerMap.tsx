"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapboxMap } from "mapbox-gl";

type Mapbox = typeof import("mapbox-gl").default;
import "mapbox-gl/dist/mapbox-gl.css";
import { TRAIL } from "@/lib/constants";
import { escapeHtml } from "@/lib/sanitize";

interface MarkerMapProps {
  latitude: number;
  longitude: number;
  name: string;
  nextMarker?: { latitude: number; longitude: number; name: string } | null;
  prevMarker?: { latitude: number; longitude: number; name: string } | null;
}

export default function MarkerMap({
  latitude,
  longitude,
  name,
  nextMarker,
  prevMarker,
}: MarkerMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<MapboxMap | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = mapContainer.current;
    if (!el) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (!token) return;

    let cancelled = false;
    let observer: IntersectionObserver | null = null;

    // Mapbox is about 450 KB of JavaScript. Fetch it only when the map is
    // close to the screen, so the rest of the page is usable first on a
    // weak signal.
    const start = async () => {
      observer?.disconnect();
      const load = async (tries = 3): Promise<Mapbox> => {
        try {
          return (await import("mapbox-gl")).default;
        } catch (e) {
          if (!tries || cancelled) throw e;
          await new Promise((r) => setTimeout(r, 2500));
          return load(tries - 1);
        }
      };
      const mapboxgl = await load();
      if (cancelled || !mapContainer.current) return;
      mapboxgl.accessToken = token;
      build(mapboxgl, mapContainer.current);
    };

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) void start();
        },
        { rootMargin: "200px" }
      );
      observer.observe(el);
    } else {
      void start();
    }

    function build(mapboxgl: Mapbox, container: HTMLDivElement) {

    map.current = new mapboxgl.Map({
      container,
      style: TRAIL.mapStyle,
      center: [longitude, latitude],
      zoom: 13,
      interactive: false,
      attributionControl: false,
    });

    map.current.addControl(
      new mapboxgl.AttributionControl({ compact: true }),
      "bottom-right"
    );

    map.current.on("load", () => {
      const m = map.current!;

      // Add trail line
      m.addSource("trail", {
        type: "geojson",
        data: "/data/cotswold-way-lite.json",
      });
      m.addLayer({
        id: "trail-line",
        type: "line",
        source: "trail",
        paint: {
          "line-color": TRAIL.trailColor,
          "line-width": 3,
          "line-opacity": 0.6,
        },
      });

      // Current marker
      const el = document.createElement("div");
      el.className = "current-marker";
      el.style.cssText =
        "width:18px;height:18px;background:#154212;border:2px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.2);";
      new mapboxgl.Marker(el)
        .setLngLat([longitude, latitude])
        .setPopup(
          new mapboxgl.Popup({ offset: 15 }).setHTML(
            `<strong style="font-family:Manrope,sans-serif;font-size:13px">${escapeHtml(name)}</strong>`
          )
        )
        .addTo(m);

      // Next/prev markers
      [nextMarker, prevMarker].forEach((adj) => {
        if (!adj) return;
        const adjEl = document.createElement("div");
        adjEl.style.cssText =
          "width:10px;height:10px;background:#154212;border:2px solid white;border-radius:50%;opacity:0.4;";
        new mapboxgl.Marker(adjEl)
          .setLngLat([adj.longitude, adj.latitude])
          .setPopup(
            new mapboxgl.Popup({ offset: 10 }).setHTML(
              `<span style="font-family:Manrope,sans-serif;font-size:12px">${escapeHtml(adj.name)}</span>`
            )
          )
          .addTo(m);
      });
      setReady(true);
    });
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      map.current?.remove();
      map.current = null;
    };
  }, [latitude, longitude, name, nextMarker, prevMarker]);

  return (
    <div className="relative w-full h-full rounded-md overflow-hidden bg-surface-container">
      {!ready && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-surface-container-high"
        />
      )}
      {/* Mapbox's CSS makes this position: relative, so size it with
          w-full h-full rather than absolute inset-0. */}
      <div ref={mapContainer} className="w-full h-full" />
    </div>
  );
}
