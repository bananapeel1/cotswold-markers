import { sunTimes } from "@/lib/launch/sun";
import { ukDate } from "@/content/launch";
import type { Heading, Leg, NextLegs } from "@/lib/nextLeg";

/** The parts of "Your next leg" worked out on the walker's phone: clock, daylight, pace, wording. */

const MIN = 60_000;
const HOUR = 60 * MIN;

/** 3.30pm */
export function clock(d: Date): string {
  const [h, m] = d
    .toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .split(":")
    .map(Number);
  return `${h % 12 || 12}.${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
}

/** "45 min", "1 hr", "2 hr 10 min", to the nearest 5 minutes. */
export function duration(minutes: number): string {
  const n = Math.max(5, Math.round(minutes / 5) * 5);
  const h = Math.floor(n / 60);
  const m = n % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
}

export const miles = (km: number) => `${(km * 0.621371).toFixed(1)} mi`;

/** Leaving now, to the nearest 5 minutes: more would promise too much. */
export function arrival(now: number, minutes: number): Date {
  return new Date(Math.round((now + minutes * MIN) / (5 * MIN)) * 5 * MIN);
}

/** Finishes "about 45 min of walking, ..." */
export function climbText({ upM, downM }: Pick<Leg, "upM" | "downM">): string {
  if (upM < 20 && downM < 20) return "nearly level";
  if (upM >= 4 * downM) return `${upM} m up, climbing nearly all the way`;
  if (downM >= 4 * upM) return `${downM} m down, falling nearly all the way`;
  return `${upM} m up and ${downM} m down`;
}

/** Share of the walking time used after a share of the distance: climbs take longer. Heights in metres, evenly spaced. */
export function paceAlong(shape: number[], km: number): (f: number) => number {
  const steps = shape.length - 1;
  const sum = [0];
  for (let i = 0; i < steps; i++) sum.push(sum[i] + (km / steps) * 12.5 + Math.max(0, shape[i + 1] - shape[i]) / 10);
  return (f) => {
    const x = Math.min(1, Math.max(0, f)) * steps;
    const i = Math.min(steps - 1, Math.floor(x));
    return (sum[i] + (sum[i + 1] - sum[i]) * (x - i)) / sum[steps];
  };
}

/** One network by name, or the range across all of them when none is picked. */
export function signalText(weakKm: number[], networks: string[], picked?: string): string {
  const k = picked ? networks.indexOf(picked) : -1;
  if (k >= 0)
    return weakKm[k] < 0.2 ? `${picked} should be good all the way.` : `${picked} is likely to be weak for ${miles(weakKm[k])} of the way.`;
  const patchy = weakKm.filter((km) => km >= 0.2);
  if (!patchy.length) return "All four networks should be good all the way.";
  return patchy.length === networks.length ? "Likely to be weak in places on every network." : "Likely to be weak in places on some networks.";
}

export type LightTone = "fine" | "low" | "dark";

/** What the light will be like on the way. States facts only: never that a walk is safe. */
export function daylight(now: number, arrive: Date, lat: number, lng: number) {
  const { rise, set, dawn, dusk } = sunTimes(ukDate(new Date(now)), lat, lng);
  const at = arrive.valueOf();
  const left = (set.valueOf() - at) / MIN;
  const result = (tone: LightTone, text: string) => ({ tone, text, rise, set, left });

  if (now >= dusk.valueOf()) return result("dark", "It's dark now, and will be all the way.");
  if (now < dawn.valueOf())
    return result("dark", `It's still dark. Sunrise is at ${clock(rise)}.`);
  if (at >= dusk.valueOf()) return result("dark", "It will be dark before you get there.");
  if (at >= set.valueOf()) return result("dark", "The sun will have set before you get there.");
  if (left < 60) return result("low", `Only about ${duration(left)} of daylight left when you get there.`);
  return result("fine", `About ${duration(left)} of daylight left when you get there.`);
}

// ── Ground, from rain measured nearby ──

export interface Ground {
  mm: number;
  days: number;
  /** When the newest reading was taken (ISO). */
  asOf: string;
}

/** A rule of thumb. Winter ground dries slowly, so from November to March it is never called dry. */
export function groundText(g: Ground, now: number): { summary: string; detail: string } | null {
  const asOf = new Date(g.asOf);
  if (now - asOf.valueOf() > 48 * HOUR) return null;
  const month = Number(ukDate(new Date(now)).slice(5, 7));
  const winter = month >= 11 || month <= 3;
  const summary =
    g.mm >= 25 ? "Likely very wet" : g.mm >= 10 ? "Likely wet" : g.mm >= 2 || winter ? "Likely damp" : "Likely dry";
  const day = asOf.toLocaleDateString("en-GB", { timeZone: "Europe/London", weekday: "short" });
  const mm = g.mm < 1 ? (g.mm > 0 ? "Under 1" : "No") : String(Math.round(g.mm));
  const rain = mm === "No" ? "No rain" : `${mm} mm of rain`;
  return { summary, detail: `${rain} in ${g.days} days to ${day} ${clock(asOf)}` };
}

// ── Pace and heading, learned from one tap to the next. Kept on the phone. ──

export interface WalkMemory {
  last?: { id: string; t: number };
  /** Their time over the average time: 1.2 is a fifth slower. */
  pace?: number;
  heading?: Heading;
  /** The phone network they picked. */
  network?: string;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** What to remember after a real tap on a plate. Returns the same object when nothing changes. */
export function afterTap(memory: WalkMemory, id: string, legs: NextLegs, now: number): WalkMemory {
  const { last } = memory;
  if (last?.id === id) {
    // Reloading the page is not a new tap, but coming back another day is.
    return now - last.t > 3 * HOUR ? { ...memory, last: { id, t: now } } : memory;
  }

  const next: WalkMemory = { ...memory, last: { id, t: now } };
  if (!last || now - last.t > 24 * HOUR) return next;

  // Coming from a marker that lies towards Campden means walking to Bath, and the other way round.
  const from = (h: Heading) => legs[h]?.behind.find((b) => b.id === last.id);
  const heading: Heading | undefined = from("bath") ? "bath" : from("campden") ? "campden" : undefined;
  if (!heading) return next;
  next.heading = heading;

  const average = from(heading)!.minutes;
  const ratio = (now - last.t) / MIN / average;
  // Too short to judge, a lift, or a long stop: says nothing about walking pace.
  if (average < 10 || ratio < 0.5 || ratio > 1.8) return next;
  const old = memory.pace;
  next.pace = Math.round(clamp(old ? (old + ratio) / 2 : 0.3 + 0.7 * ratio, 0.6, 1.6) * 100) / 100;
  return next;
}
