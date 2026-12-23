import Link from "next/link";
import { Marker } from "@/data/types";
import type { Leg } from "@/lib/nextLeg";
import { duration, miles } from "@/lib/legTiming";

interface TrailProgressProps {
  currentMarker: Marker;
  upcomingMarkers: Marker[];
  /** Measured walks to the upcoming markers, where known. */
  legs?: Leg[];
}

export default function TrailProgress({
  currentMarker,
  upcomingMarkers,
  legs = [],
}: TrailProgressProps) {
  const stops = [currentMarker, ...upcomingMarkers.slice(0, 2)];

  return (
    <section className="bg-surface-container-low rounded-md p-6 mx-4">
      <h3 className="font-headline font-bold text-lg mb-6 flex items-center gap-2">
        <span aria-hidden="true" className="material-symbols-outlined text-primary">alt_route</span>
        What&apos;s Next, towards Bath
      </h3>

      <div className="space-y-0 mb-3">
        {stops.map((stop, i) => {
          const isFirst = i === 0;
          const isLast = i === stops.length - 1;
          // Round to 0.1 mi: subtracting decimal miles can give 3.4000000000000004
          const distance = Math.round((stop.trailMile - currentMarker.trailMile) * 10) / 10;
          const leg = legs.find((l) => l.id === stop.id);

          return (
            <div key={stop.id} className="relative pl-8 pb-6 last:pb-0">
              {!isLast && (
                <div className="absolute left-[7px] top-3 bottom-0 w-[2px] bg-outline-variant/20" />
              )}
              <div
                className={`absolute left-0 top-1 rounded-full ${
                  isFirst
                    ? "w-4 h-4 bg-primary ring-4 ring-primary/20"
                    : "w-3 h-3 bg-surface-container-highest ring-4 ring-surface-container-low mt-0.5 ml-0.5"
                }`}
              />
              <Link href={`/m/${stop.shortCode}`} className="block">
                <p className={`text-sm font-bold ${isFirst ? "text-primary" : "text-on-surface"}`}>
                  {stop.name}
                </p>
                {isFirst ? (
                  <p className="text-sm text-secondary">You are here · Mile {stop.trailMile} · {stop.elevation_m}m</p>
                ) : (
                  <p className="text-sm text-secondary flex items-center gap-2">
                    <span>{leg ? miles(leg.km) : `${distance} mi`}</span>
                    <span className="text-tertiary font-bold">
                      ~{duration(leg ? leg.minutes : distance * 24)}
                    </span>
                    {stop.elevation_m !== undefined && currentMarker.elevation_m !== undefined && (
                      <span className="text-tertiary">
                        {stop.elevation_m >= currentMarker.elevation_m ? "↑" : "↓"}
                        {Math.abs(stop.elevation_m - currentMarker.elevation_m)}m
                      </span>
                    )}
                  </p>
                )}
              </Link>
            </div>
          );
        })}
      </div>

      <Link
        href="/trail"
        className="flex items-center justify-center gap-1.5 text-xs text-primary font-bold py-2 hover:underline"
      >
        <span aria-hidden="true" className="material-symbols-outlined text-sm">map</span>
        View full trail map
      </Link>
    </section>
  );
}
