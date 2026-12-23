import { describe, it, expect } from "vitest";
import type { Marker, POI } from "@/data/types";
import profile from "@/data/trail-profile.json";
import { NETWORKS, nextLegs, profileIndex } from "@/lib/nextLeg";
import {
  afterTap, arrival, climbText, clock, daylight, duration, groundText, paceAlong, signalText, type WalkMemory,
} from "@/lib/legTiming";
import { legWalks, walkBetween } from "@/lib/legWalk";
import { SHEET, frameCells, printDates, printMap } from "@/lib/finisherPrint";
import { onMap, stripTile, wayMap } from "@/lib/way";
import { SEASONS, smallPainting } from "@/lib/markerPainting";
import VIEWS from "@/data/painting-views.json";
import { existsSync } from "node:fs";
import { nearestGauges, totalRain, type Reading } from "@/lib/rainfall";
import { assetsIn, picturesIn } from "@/lib/saveMarkers";

const at = (km: number) => profile.pts[Math.round(km * 10)];
const marker = (id: string, km: number, prev: string | null, next: string | null) =>
  ({
    id, shortCode: id.toUpperCase(), name: id,
    latitude: at(km)[0], longitude: at(km)[1],
    prevMarkerId: prev, nextMarkerId: next,
  }) as Marker;

// Winchcombe, Sudeley, Belas Knap, Postlip, by distance along the line
const markers = [
  marker("win", 28.8, null, "sud"),
  marker("sud", 29.2, "win", "bel"),
  marker("bel", 32.3, "sud", "pos"),
  marker("pos", 36.1, "bel", null),
];
const [win, sud, bel, pos] = markers;

describe("trail profile", () => {
  it("has a height and a signal value for every point", () => {
    expect(profile.heights).toHaveLength(profile.pts.length);
    expect(profile.weak).toHaveLength(profile.pts.length);
    expect(Math.max(...profile.heights)).toBeLessThan(335); // Cleeve Hill, the top of the Cotswolds, is 330 m
  });
});

describe("nextLegs", () => {
  it("measures the climb from Sudeley to Belas Knap", () => {
    const leg = nextLegs(sud, markers).bath!.ahead[0];
    expect(leg).toMatchObject({ id: "bel", km: 3.1 });
    expect(leg.upM).toBeGreaterThan(190);
    expect(leg.upM).toBeLessThan(225);
    expect(leg.downM).toBeLessThan(15);
    expect(leg.minutes).toBeGreaterThan(55);
    expect(leg.minutes).toBeLessThan(65);
  });

  it("swaps up and down, and takes less time, going the other way", () => {
    const up = nextLegs(sud, markers).bath!.ahead[0];
    const down = nextLegs(bel, markers).campden!.ahead[0];
    expect([down.upM, down.downM]).toEqual([up.downM, up.upM]);
    expect(down.minutes).toBeLessThan(up.minutes);
  });

  it("adds up along the way and knows the time from the marker behind", () => {
    const { ahead, behind } = nextLegs(bel, markers).bath!;
    expect(ahead.map((l) => l.id)).toEqual(["pos"]);
    expect(behind.map((b) => b.id)).toEqual(["sud", "win"]);
    expect(behind[0].minutes).toBe(nextLegs(sud, markers).bath!.ahead[0].minutes);
  });

  it("offers only the way back at the end", () => {
    expect(Object.keys(nextLegs(pos, markers))).toEqual(["campden"]);
  });

  it("stops at a neighbour that is off the line or the wrong way", () => {
    const far = { ...bel, latitude: 52.5 };
    expect(nextLegs(sud, [win, sud, far]).bath).toBeUndefined();
    const wrong = { ...sud, nextMarkerId: "win" };
    expect(nextLegs(wrong, [win, wrong]).bath).toBeUndefined();
    expect(profileIndex(51.5, -0.1)).toBeNull();
  });

  it("never finds more weak signal than there is path", () => {
    for (const leg of nextLegs(win, markers).bath!.ahead)
      for (const km of leg.weakKm) expect(km).toBeLessThanOrEqual(leg.km);
  });
});

describe("times and wording", () => {
  it("writes UK clock times, summer and winter", () => {
    expect(clock(new Date("2026-12-22T15:30:00Z"))).toBe("3.30pm");
    expect(clock(new Date("2026-06-22T11:05:00Z"))).toBe("12.05pm");
    expect(clock(new Date("2026-12-22T00:10:00Z"))).toBe("12.10am");
  });

  it("rounds arrival and durations to 5 minutes", () => {
    expect(clock(arrival(Date.parse("2026-12-22T14:01:00Z"), 60))).toBe("3.00pm");
    expect([2, 58, 60, 131].map(duration)).toEqual(["5 min", "1 hr", "1 hr", "2 hr 10 min"]);
  });

  it("describes the climb", () => {
    expect(climbText({ upM: 208, downM: 5 })).toBe("208 m up");
    expect(climbText({ upM: 0, downM: 190 })).toBe("190 m down");
    expect(climbText({ upM: 80, downM: 60 })).toBe("80 m up and 60 m down");
    expect(climbText({ upM: 8, downM: 3 })).toBe("nearly level");
  });

  it("answers for the network they picked", () => {
    const weak = [0, 1.6, 0.1, 0];
    expect(signalText(weak, NETWORKS)).toBe("mixed");
    expect(signalText(weak, NETWORKS, "O2")).toBe("weak for 1.0 mi");
    expect(signalText(weak, NETWORKS, "Three")).toBe("good all the way");
    expect(signalText([1, 1, 1, 1], NETWORKS)).toBe("weak in places");
    expect(signalText([0, 0, 0, 0], NETWORKS)).toBe("good all the way");
  });
});

describe("daylight", () => {
  const light = (now: string, minutes: number) => {
    const t = Date.parse(now);
    return daylight(t, arrival(t, minutes), 51.93, -1.96);
  };
  it("grows more serious as the light goes (sunset 3.58pm on 22 December)", () => {
    expect(light("2026-12-22T11:00:00Z", 60)).toMatchObject({ tone: "fine" });
    expect(light("2026-12-22T14:30:00Z", 60)).toMatchObject({ tone: "low", text: expect.stringContaining("30 min") });
    expect(light("2026-12-22T15:10:00Z", 60)).toMatchObject({ tone: "dark", text: expect.stringContaining("have set") });
    expect(light("2026-12-22T15:50:00Z", 60)).toMatchObject({ tone: "dark", text: expect.stringContaining("dark before") });
    expect(light("2026-12-22T20:00:00Z", 60)).toMatchObject({ tone: "dark", text: expect.stringContaining("dark now") });
    expect(light("2026-12-22T05:00:00Z", 60)).toMatchObject({ tone: "dark", text: expect.stringContaining("Sunrise") });
  });
  it("doesn't warn on a summer evening", () => {
    expect(light("2026-06-21T17:00:00Z", 60).tone).toBe("fine");
  });
});

describe("learning from taps", () => {
  const T = Date.parse("2027-03-06T10:00:00Z");
  const min = 60_000;
  const legsAtBel = nextLegs(bel, markers);
  const average = legsAtBel.bath!.behind[0].minutes;
  const tapped = (after: number, memory: WalkMemory = {}) =>
    afterTap({ ...memory, last: { id: "sud", t: T } }, "bel", legsAtBel, T + after * min);

  it("learns a slower pace and the direction from the second tap", () => {
    const m = tapped(average * 1.4);
    expect(m.heading).toBe("bath");
    expect(m.pace).toBeCloseTo(1.28, 2);
    expect(m.last).toEqual({ id: "bel", t: T + average * 1.4 * min });
  });

  it("averages later taps in", () => {
    expect(tapped(average, { pace: 1.4 }).pace).toBeCloseTo(1.2, 2);
  });

  it("ignores lifts, long lunches and the day before", () => {
    expect(tapped(10).pace).toBeUndefined();
    expect(tapped(average + 120).pace).toBeUndefined();
    expect(tapped(average + 120).heading).toBe("bath");
    expect(tapped(25 * 60).heading).toBeUndefined();
  });

  it("sees a walk towards Campden", () => {
    expect(afterTap({ last: { id: "pos", t: T } }, "bel", legsAtBel, T + 50 * min).heading).toBe("campden");
  });

  it("knows the direction at the last marker, where there is no way on", () => {
    const m = afterTap({ last: { id: "bel", t: T }, heading: "bath" }, "pos", nextLegs(pos, markers), T + 50 * min);
    expect(m.last?.id).toBe("pos");
    expect(m.heading).toBe("bath");
  });

  it("treats a reload as the same tap", () => {
    const memory: WalkMemory = { last: { id: "bel", t: T } };
    expect(afterTap(memory, "bel", legsAtBel, T + 20 * min)).toBe(memory);
  });
});

describe("ground", () => {
  const now = Date.parse("2026-12-23T09:00:00Z");
  const readings = (count: number, value: number, end = now - 6 * 3600e3, measure = "a"): Reading[] =>
    Array.from({ length: count }, (_, i) => ({ dateTime: new Date(end - i * 900e3).toISOString(), measure, value }));

  it("adds up three days and no more", () => {
    expect(totalRain(readings(480, 0.1), now)).toMatchObject({ mm: 28.8, days: 3 });
  });
  it("doesn't add two gauges at one station together, or count bad values", () => {
    const r = [...readings(288, 0.1), ...readings(200, 0.1, undefined, "b")];
    r.push({ dateTime: new Date(now - 7 * 3600e3 + 1).toISOString(), measure: "a", value: 900 });
    expect(totalRain(r, now)?.mm).toBe(28.8);
  });
  it("gives nothing for gaps or old readings", () => {
    expect(totalRain(readings(100, 0.1), now)).toBeNull();
    expect(totalRain(readings(288, 0.1, now - 40 * 3600e3), now)).toBeNull();
    expect(totalRain([], now)).toBeNull();
  });
  it("picks the nearest gauges and skips odd names", () => {
    const g = (notation: string, lat: number) => ({ notation, lat, long: -2 });
    const list = [g("far", 53), g("near", 51.91), g("../x", 51.9), g("mid", 51.95)];
    expect(nearestGauges(list, 51.9, -2).map((x) => x.notation)).toEqual(["near", "mid"]);
  });
  it("never calls winter ground dry, and drops stale figures", () => {
    const g = { mm: 0, days: 3, asOf: "2026-12-22T23:00:00Z" };
    expect(groundText(g, now)).toEqual({ summary: "Likely damp", detail: "No rain in 3 days to Tue 11.00pm" });
    expect(groundText({ ...g, asOf: "2026-07-01T06:00:00Z" }, Date.parse("2026-07-01T12:00:00Z"))?.summary).toBe("Likely dry");
    expect(groundText({ ...g, mm: 18 }, now)?.summary).toBe("Likely wet");
    expect(groundText(g, now + 3 * 864e5)).toBeNull();
  });
});

describe("saving markers", () => {
  it("finds the scripts, styles and pictures a page needs", () => {
    const html = `<link href="/_next/static/css/a1.css"/><script src="/_next/static/chunks/m-%5Bid%5D.js?dpl=x"></script>
      <script>self.x="/_next/static/chunks/b.js"</script><img alt="" src="/images/logo.webp"/><img src="https://other.example/p.jpg"/><img src="//other.example/q.jpg"/>`;
    expect(assetsIn(html)).toEqual([
      "/_next/static/css/a1.css", "/_next/static/chunks/m-%5Bid%5D.js?dpl=x", "/_next/static/chunks/b.js",
    ]);
    expect(picturesIn(html)).toEqual(["/images/logo.webp"]);
  });
});

describe("the strip map", () => {
  const walks = legWalks(sud, markers, nextLegs(sud, markers), []);

  it("has a walk each way, with times that only go up", () => {
    for (const walk of [walks.bath!, walks.campden!]) {
      const shares = walk.stops.map((s) => s.share);
      expect(shares).toEqual([...shares].sort((a, b) => a - b));
      for (const s of shares) expect(s > 0 && s < 1).toBe(true);
    }
  });

  it("keeps what is at a marker apart from what is on the way", () => {
    const poi = (name: string, type: POI["type"], i: number): POI => ({
      id: name, name, type, description: "", latitude: at(i / 10)[0], longitude: at(i / 10)[1], openingHours: null, nearestMarkerIds: [],
    });
    const walk = walkBetween(1000, 1030, [poi("Here", "cafe", 1001), poi("Way", "water", 1015), poi("There", "pub", 1029)]);
    expect(walk.there).toEqual(["pub"]);
    expect(walk.stops.map((s) => s.name)).toContain("Way");
    expect(walk.stops.some((s) => s.name === "Here" || s.name === "There")).toBe(false);
  });

  it("lists what they pass in the order they pass it", () => {
    const poi = (name: string, type: POI["type"], km: number, extra: Partial<POI> = {}): POI => ({
      id: name, name, type, description: "", latitude: at(km)[0], longitude: at(km)[1], openingHours: null, nearestMarkerIds: [], ...extra,
    });
    const pois = [
      poi("Far pub", "pub", 90), poi("Inn", "pub", 101.4), poi("Next door", "pub", 101.6), poi("Tap", "water", 100.6),
      poi("Bed", "accommodation", 101),
    ];
    const there = walkBetween(1000, 1030, pois).stops;
    expect(there.map((s) => s.km)).toEqual([...there.map((s) => s.km)].sort((a, b) => a - b));
    expect(there.map((s) => s.name)).toEqual(expect.arrayContaining(["Tap", "The A4135", "Dursley"]));
    expect(there.filter((s) => s.kind === "pub")).toHaveLength(1);
    expect(there.some((s) => s.name === "Far pub" || s.name === "Bed")).toBe(false);
    const back = walkBetween(1030, 1000, pois).stops;
    expect(back.find((s) => s.name === "Tap")!.km).toBeCloseTo(2.4, 5);
    expect(back.find((s) => s.name === "Tap")!.note).toBeUndefined();
  });

  it("has every picture it asks for", () => {
    for (const p of ["ink", ...SEASONS] as const) {
      expect(existsSync(`public${wayMap(p)}`)).toBe(true);
      for (const k of ["here", "there", "path", "pub", "cafe", "water", "toilets", "shop", "historic", "wood", "road", "place", "top"] as const)
        expect(existsSync(`public${stripTile(k, p)}`), `${k} ${p}`).toBe(true);
      for (const code of Object.keys(VIEWS)) expect(existsSync(`public${smallPainting(code, p)}`), `${code} ${p}`).toBe(true);
    }
  });

  it("puts Chipping Campden top right and Bath bottom left on the map", () => {
    expect(onMap(52.0503, -1.7817, 140)).toMatchObject({ x: expect.closeTo(83, 0), y: expect.closeTo(12.7, 0) });
    expect(onMap(51.3813, -2.3595, 25).y).toBeGreaterThan(85);
  });

  it("walks slower uphill", () => {
    const time = paceAlong([0, 100, 100], 2);
    expect(time(0)).toBe(0);
    expect(time(1)).toBe(1);
    expect(time(0.5)).toBeCloseTo(22.5 / 35, 3);
  });
});

describe("the finisher's print", () => {
  it("gives every post a place, without overlaps", () => {
    for (const n of [50, 57, 60]) {
      const cells = frameCells(n);
      expect(cells.length - n).toBe(n % 2);
      expect(new Set(cells.map((c) => `${Math.round(c.x)},${Math.round(c.y)}`)).size).toBe(cells.length);
      for (const c of cells) expect(c.x >= 0 && c.y >= 0 && c.x + c.w <= SHEET.w && c.y + c.h <= SHEET.h).toBe(true);
    }
  });
  it("words the dates, and leaves them out when one is missing", () => {
    expect(printDates(["2026-10-12T09:00:00Z", "2026-04-04T09:00:00Z"])).toBe("between 4 April and 12 October 2026");
    expect(printDates(["2025-10-12T09:00:00Z", "2026-04-04T09:00:00Z"])).toBe("between 12 October 2025 and 4 April 2026");
    expect(printDates(["2026-04-04T09:00:00Z"])).toBe("on 4 April 2026");
    expect(printDates(["2026-04-04T09:00:00Z", undefined])).toBe("");
  });
  it("has a large map for each season", () => {
    for (const s of SEASONS) expect(existsSync(`public${printMap(s)}`), s).toBe(true);
  });
});
