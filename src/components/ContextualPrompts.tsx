"use client";

import { useState } from "react";
import { POI } from "@/data/types";
import { haversineDistance } from "@/lib/geo";
import type { WeatherData } from "@/hooks/useWeather";

interface ContextualPromptsProps {
  markerLat: number;
  markerLng: number;
  pois: POI[];
  weather?: WeatherData | null;
  title?: string;
}

interface POIWithDist extends POI {
  dist: number;
}

type Category = "food" | "water" | "rest" | "supplies";

const CATEGORIES: {
  id: Category;
  icon: string;
  label: string;
  types: string[];
  iconBg: string;
  iconColour: string;
  accent: string; // CSS colour for left border
}[] = [
  { id: "food", icon: "restaurant", label: "Hungry?", types: ["pub", "cafe"], iconBg: "#fffbeb", iconColour: "#b45309", accent: "#f59e0b" },
  { id: "water", icon: "water_drop", label: "Thirsty?", types: ["water"], iconBg: "#f0f9ff", iconColour: "#0284c7", accent: "#0ea5e9" },
  { id: "rest", icon: "cottage", label: "Need a break?", types: ["accommodation", "campsite"], iconBg: "#ecfdf5", iconColour: "#047857", accent: "#10b981" },
  { id: "supplies", icon: "shopping_bag", label: "Need supplies?", types: ["shop", "pharmacy"], iconBg: "#f5f3ff", iconColour: "#7c3aed", accent: "#8b5cf6" },
];

function formatDist(miles: number): string {
  if (miles < 0.1) return "Right here";
  if (miles < 1) return `${(miles * 1760).toFixed(0)} yards`;
  return `${miles.toFixed(1)} mi`;
}

function getTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    pub: "Pub",
    cafe: "Café",
    water: "Water",
    shop: "Shop",
    toilets: "Toilets",
    accommodation: "Stay",
    campsite: "Campsite",
    pharmacy: "Pharmacy",
    medical: "Medical",
    historic: "Historic Site",
  };
  return labels[type] || type;
}

function getWeatherOrder(weather: WeatherData | null | undefined): Category[] {
  const defaultOrder: Category[] = ["food", "water", "rest", "supplies"];
  if (!weather) return defaultOrder;

  const hour = new Date().getHours();

  // Raining: shelter first
  if (weather.isRaining) return ["rest", "food", "water", "supplies"];
  // Hot: water first
  if (weather.isHot) return ["water", "food", "rest", "supplies"];
  // Late afternoon: accommodation first
  if (hour >= 15) return ["rest", "food", "water", "supplies"];

  return defaultOrder;
}

function getWeatherIcon(weather: WeatherData | null | undefined): string {
  if (!weather) return "";
  if (weather.isRaining) return "water_drop";
  if (weather.isHot) return "wb_sunny";
  if (weather.weatherCode <= 1) return "wb_sunny";
  if (weather.weatherCode <= 3) return "cloud";
  return "cloud";
}

export default function ContextualPrompts({
  markerLat,
  markerLng,
  pois,
  weather,
  title = "Discovery",
}: ContextualPromptsProps) {
  const [expanded, setExpanded] = useState<Category | null>(null);
  const categoryOrder = getWeatherOrder(weather);

  function getMatches(types: string[]): POIWithDist[] {
    return pois
      .filter((p) => types.includes(p.type))
      .map((p) => ({
        ...p,
        dist: haversineDistance(markerLat, markerLng, p.latitude, p.longitude),
      }))
      // Partners lead their card; everything else nearest first
      .sort((a, b) => Number(!!b.sponsored) - Number(!!a.sponsored) || a.dist - b.dist);
  }

  function directionsUrl(lat: number, lng: number): string {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
  }

  return (
    <section className="space-y-4 px-4">
      <div className="flex items-center justify-between px-2">
        <h3 className="font-headline font-bold text-lg">{title}</h3>
        {weather && (
          <span className="text-[10px] font-bold text-secondary flex items-center gap-1 bg-surface-container px-3 py-1 rounded-full">
            <span aria-hidden="true" className="material-symbols-outlined text-xs">{getWeatherIcon(weather)}</span>
            {Math.round(weather.temperature)}°C · {weather.description}
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {categoryOrder.map((catId) => {
          const cat = CATEGORIES.find((c) => c.id === catId)!;
          const matches = getMatches(cat.types);
          const nearest = matches[0];
          const isExpanded = expanded === cat.id;

          return (
            <div key={cat.id} className="col-span-1">
              {/* Card */}
              <button
                onClick={() => setExpanded(isExpanded ? null : cat.id)}
                className={`w-full h-full text-left bg-surface-container-lowest p-4 rounded-md shadow-ambient hover:shadow-lg transition-all active:scale-[0.97] duration-200 flex flex-col ${
                  isExpanded ? "ring-2 ring-primary/20" : ""
                }`}
                style={{ borderLeft: `3px solid ${cat.accent}` }}
              >
                {nearest?.sponsored && (
                  <span className="self-start -mt-1 mb-2 text-[9px] font-bold uppercase tracking-widest text-on-primary-fixed bg-primary-fixed px-2 py-0.5 rounded-full">
                    Partner
                  </span>
                )}
                <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ backgroundColor: cat.iconBg }}>
                  <span aria-hidden="true" className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1", color: cat.iconColour }}>
                    {cat.icon}
                  </span>
                </div>
                <p className="font-headline font-bold text-sm">{cat.label}</p>
                <p className="text-[11px] text-secondary leading-tight mt-1 line-clamp-2">
                  {nearest
                    ? nearest.name
                    : "None nearby — check the next village."}
                </p>
                {nearest && (
                  <span className="inline-flex items-center gap-1 mt-auto pt-2 text-[10px] font-bold text-primary">
                    <span aria-hidden="true" className="material-symbols-outlined text-xs">
                      near_me
                    </span>
                    {formatDist(nearest.dist)}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Nearest toilet — full-width strip */}
      {(() => {
        const toilets = getMatches(["toilets"]);
        const nearest = toilets[0];
        return nearest ? (
          <button
            onClick={() => {
              window.open(
                `https://www.google.com/maps/dir/?api=1&destination=${nearest.latitude},${nearest.longitude}&travelmode=walking`,
                "_blank"
              );
            }}
            className="w-full flex items-center gap-3 bg-surface-container rounded-md px-4 py-3 active:scale-[0.98] transition-all hover:bg-surface-container-high"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-tertiary">wc</span>
            <div className="flex-1 text-left min-w-0">
              <p className="text-xs font-bold truncate">
                {nearest.name}
                {nearest.accessibility === "accessible" && (
                  <span className="ml-1.5" title="Accessible toilet" aria-label="Accessible toilet">♿</span>
                )}
              </p>
              {nearest.openingHours && (
                <p className="text-[10px] text-secondary">{nearest.openingHours}</p>
              )}
            </div>
            <span className="text-[10px] font-bold text-primary flex items-center gap-1 flex-shrink-0">
              <span aria-hidden="true" className="material-symbols-outlined text-xs">near_me</span>
              {formatDist(nearest.dist)}
            </span>
          </button>
        ) : null;
      })()}

      {/* Expanded POI list */}
      {expanded && (
        <div className="bg-surface-container-lowest rounded-md p-4 shadow-ambient animate-fade-in-up space-y-3 overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-headline font-bold text-base">
              {CATEGORIES.find((c) => c.id === expanded)?.label}
            </h4>
            <button aria-label="Close"
              onClick={() => setExpanded(null)}
              className="p-1 hover:bg-surface-container rounded-full"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-secondary text-lg">
                close
              </span>
            </button>
          </div>

          {getMatches(
            CATEGORIES.find((c) => c.id === expanded)?.types || []
          ).map((poi) => (
            <div
              key={poi.id}
              className="p-3 rounded-md bg-surface-container/50 hover:bg-surface-container transition-colors"
            >
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <p className="font-bold text-sm">{poi.name}</p>
                {poi.sponsored && (
                  <span className="text-[9px] font-bold uppercase tracking-wider bg-primary-fixed text-on-primary-fixed px-2 py-0.5 rounded-full">
                    Partner
                  </span>
                )}
                <span className="text-[9px] font-bold uppercase tracking-wider bg-surface-container-high px-2 py-0.5 rounded-full text-secondary">
                  {getTypeLabel(poi.type)}
                </span>
                <span className="text-[10px] font-bold text-primary ml-auto">
                  {formatDist(poi.dist)}
                </span>
              </div>
              <p className="text-[11px] text-secondary leading-snug mb-2">
                {poi.description}
              </p>
              <div className="flex items-center justify-between">
                {poi.openingHours ? (
                  <p className="text-[10px] text-on-surface-variant flex items-center gap-1">
                    <span aria-hidden="true" className="material-symbols-outlined text-xs">
                      schedule
                    </span>
                    {poi.openingHours}
                  </p>
                ) : <span />}
                <a
                  href={directionsUrl(poi.latitude, poi.longitude)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 bg-primary text-on-primary text-[10px] font-bold px-3 py-1.5 rounded-full active:scale-95 transition-transform"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-xs">
                    directions_walk
                  </span>
                  Directions
                </a>
              </div>
            </div>
          ))}

          {getMatches(
            CATEGORIES.find((c) => c.id === expanded)?.types || []
          ).length === 0 && (
            <p className="text-sm text-secondary text-center py-4">
              No stops found near this marker. Try the next one along the trail.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
