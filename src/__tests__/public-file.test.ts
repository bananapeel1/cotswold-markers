import { describe, it, expect, vi } from "vitest";

vi.mock("fs/promises", () => ({
  readFile: vi.fn(async () => {
    throw Object.assign(new Error("no such file or directory"), { code: "ENOENT" });
  }),
}));

import { readPublicFile } from "@/lib/publicFile";

describe("readPublicFile without /public on disk (Worker runtime)", () => {
  it("falls back to the copy embedded at build time", async () => {
    const markers = JSON.parse(await readPublicFile("/data/markers.json"));
    expect(Array.isArray(markers)).toBe(true);
    expect(markers.length).toBeGreaterThan(0);
  });

  it("covers route geometry files in subfolders", async () => {
    const geo = JSON.parse(await readPublicFile("data/routes/gateways-dursley-eastern-loop.geojson"));
    expect(geo.type).toBeDefined();
  });

  it("says clearly when a file is in neither place", async () => {
    await expect(readPublicFile("data/nope.json")).rejects.toThrow(/not on disk .* or embedded/);
  });
});
