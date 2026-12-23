import { existsSync, readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import views from "@/data/painting-views.json";
import {
  SEASONS, SKIES, isRain, lightAt, paintingFiles, paintingView, sceneText, seasonFor, sunBearing, sunInView,
} from "@/lib/markerPainting";
import { sunTimes } from "@/lib/launch/sun";

const TOWER = [52.02491, -1.83518] as const;

describe("painting files", () => {
  it("has every season, the ink and the mask for every painted marker", () => {
    const missing = Object.keys(views).flatMap((code) =>
      SEASONS.flatMap((s) => Object.values(paintingFiles(code, s))).filter((f) => !existsSync(`public${f}`))
    );
    expect(missing).toEqual([]);
    expect(Object.values(SKIES).every((f) => existsSync(`public${f}`))).toBe(true);
  });

  it("covers every marker in the repo data", () => {
    const markers: { shortCode: string }[] = JSON.parse(readFileSync("public/data/markers.json", "utf8"));
    expect(markers.filter((m) => !paintingView(m.shortCode))).toEqual([]);
  });

  it("knows a marker in any case, and says so when there is no painting", () => {
    expect(paintingView("cw04")?.hills.length).toBeGreaterThan(0);
    expect(paintingView("CW99")).toBeNull();
  });
});

describe("season", () => {
  const on = (day: string, code?: number) => seasonFor(new Date(`${day}T12:00:00Z`), code);
  it("follows the calendar", () => {
    expect([on("2027-02-28"), on("2027-03-01"), on("2027-06-01"), on("2027-09-14"), on("2027-09-15"), on("2026-12-01")])
      .toEqual(["winter", "spring", "summer", "summer", "autumn", "winter"]);
  });
  it("turns white only when it is snowing, and snow is not rain", () => {
    expect(on("2027-01-10", 73)).toBe("snow");
    expect(on("2027-01-10", 86)).toBe("snow");
    expect(isRain(73)).toBe(false);
    expect([51, 65, 81, 95].every((c) => isRain(c))).toBe(true);
    expect([undefined, 0, 3, 45].some((c) => isRain(c))).toBe(false);
  });
});

describe("light", () => {
  it("goes from day to gold to night around sunset", () => {
    const { set } = sunTimes("2027-03-29", ...TOWER);
    const at = (min: number) => lightAt(new Date(set.valueOf() + min * 60_000), ...TOWER);
    expect(at(-180)).toMatchObject({ gold: 0, night: 0 });
    expect(at(0).gold).toBeGreaterThan(0.9);
    expect(at(0).night).toBe(0);
    expect(at(90).night).toBe(1);
  });

  it("puts the late March sunset behind Herefordshire Beacon at Broadway Tower", () => {
    const { set } = sunTimes("2027-03-29", ...TOWER);
    // The hill bears 278° and stands a little above the flat horizon
    expect(sunBearing(new Date(set.valueOf() - 5 * 60_000), ...TOWER)).toBeGreaterThan(275);
    expect(sunBearing(set, ...TOWER)).toBeLessThan(282);
    const place = sunInView(paintingView("CW04")!, set, ...TOWER);
    expect(place![0]).toBeGreaterThan(0.45);
    expect(place![0]).toBeLessThan(0.65);
  });

  it("has the sun in the east before noon, whatever the phone's time zone", () => {
    expect(sunBearing(new Date("2026-12-23T08:30:00Z"), ...TOWER)).toBeLessThan(140);
    expect(sunBearing(new Date("2026-12-23T15:30:00Z"), ...TOWER)).toBeGreaterThan(220);
    expect(lightAt(new Date("2026-12-23T07:00:00Z"), ...TOWER).night).toBe(1);
  });

  it("leaves the sun out when it is behind the walker or high up", () => {
    const view = paintingView("CW04")!;
    const { rise } = sunTimes("2027-03-29", ...TOWER);
    expect(sunInView(view, rise, ...TOWER)).toBeNull();
    expect(sunInView(view, new Date("2027-06-21T12:00:00Z"), ...TOWER)).toBeNull();
  });
});

describe("caption", () => {
  it("says what is painted", () => {
    const day = { gold: 0, night: 0, altitude: 20 };
    expect(sceneText("autumn", day, true, false)).toBe("an autumn day in the rain");
    expect(sceneText("snow", { gold: 1, night: 1, altitude: -9 }, true, false)).toBe("a snowy night");
    expect(sceneText("winter", { gold: 1, night: 0, altitude: 1 }, false, true)).toBe("a winter sunrise");
  });
});
