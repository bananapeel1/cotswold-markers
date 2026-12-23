"use client";

import { useState } from "react";
import { OPENING_DAY } from "@/content/poster";

/** Choose a walk day and put it in the calendar, without signing up for anything. */
export default function PickDay({ min, first }: { min: string; first: string }) {
  const [day, setDay] = useState(first);
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= min && day <= "2030-12-31";
  const long = ok
    ? new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    : "";
  return (
    <>
      <label htmlFor="po-day">When are you going?</label>
      <input id="po-day" type="date" min={min} max="2030-12-31" value={day} onChange={(e) => setDay(e.target.value)} aria-describedby="po-day-is" />
      <output id="po-day-is" htmlFor="po-day">
        {ok
          ? `${long}.${day === OPENING_DAY ? " Opening day." : ""}`
          : min === OPENING_DAY
            ? "The first posts open on 1 March 2027, so pick that day or later."
            : "Pick today or later."}
      </output>
      {ok ? (
        <a className="po-btn" href={`/api/calendar?day=${day}&time=09:30`}>
          Put it in my calendar
        </a>
      ) : (
        <span className="po-btn po-rest" aria-disabled="true">
          Put it in my calendar
        </span>
      )}
    </>
  );
}
