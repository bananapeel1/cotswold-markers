"use client";

import { useSyncExternalStore } from "react";
import { PILOT_PLATES, pilotPlateFor } from "@/content/pilot";
import { OPENS, ukDate } from "@/content/launch";

const subscribe = () => () => {};
const fromPilot = () => new URLSearchParams(window.location.search).get("from") === "pilot";

/**
 * "Plate P05 of 20 · TrailTap pilot", shown only when the page was opened
 * from /pilot (?from=pilot). Read in the browser so the page itself can be
 * cached once for everyone.
 */
export default function PilotPlateLine({ markerId }: { markerId: string }) {
  const show = useSyncExternalStore(subscribe, fromPilot, () => false);
  const plate = pilotPlateFor(markerId);
  if (!show || !plate) return null;

  return (
    <p className="mx-4 mt-4 flex items-center justify-between gap-3 rounded-md bg-surface-container px-4 py-3 text-sm text-on-surface">
      <span>
        <strong className="font-headline">Plate {plate.plate} of {PILOT_PLATES.length}</strong>
        {" · "}TrailTap pilot{ukDate() >= OPENS.firstStretch ? "" : ", from 1 March 2027"}
      </span>
      <a href={`/pilot#${plate.plate}`} className="shrink-0 font-bold text-primary underline underline-offset-4">
        Pilot map
      </a>
    </p>
  );
}
