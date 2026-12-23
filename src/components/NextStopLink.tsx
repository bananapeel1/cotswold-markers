"use client";

import { useSyncExternalStore } from "react";
import { pickHeading, type NextLegs } from "@/lib/nextLeg";
import { duration, miles } from "@/lib/legTiming";
import { emptyWalk, readWalk, subscribeWalk } from "@/lib/walkMemory";

/** The next post in one line near the top. It jumps to the whole walk further down. */
export default function NextStopLink({ legs }: { legs: NextLegs }) {
  const memory = useSyncExternalStore(subscribeWalk, readWalk, emptyWalk);
  const heading = pickHeading(legs, memory.heading);
  const leg = heading && legs[heading]?.ahead[0];
  if (!leg) return null;
  return (
    <a href="#next-leg" className="mx-4 flex min-h-14 items-center gap-3 rounded-md bg-surface-container px-4 py-3 transition-colors hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-primary">
      <span aria-hidden="true" className="material-symbols-outlined text-primary">alt_route</span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-sm font-bold text-on-surface">Next: {leg.name}</span>
        <span className="block text-sm text-secondary">{miles(leg.km)}, about {duration(leg.minutes * (memory.pace ?? 1))} on foot</span>
      </span>
      <span aria-hidden="true" className="material-symbols-outlined text-primary">arrow_downward</span>
    </a>
  );
}
