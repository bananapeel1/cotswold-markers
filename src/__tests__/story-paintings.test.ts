import { existsSync } from "fs";
import { describe, expect, it } from "vitest";
import { paintedStory, storyFiles } from "@/lib/storyPaintings";
import type { Story } from "@/data/types";

const story = (body: string, more: Partial<Story> = {}): Story => ({
  id: "story-broadway-falcons", title: "t", summary: "s", body, category: "nature",
  imageUrl: null, attribution: null, markerIds: ["cw-02-broadway-tower"], ...more,
});

describe("painted stories", () => {
  it("has all three files for the picture", () => {
    const told = paintedStory([story("A Whitley bomber came down here.")]);
    expect(told).not.toBeNull();
    for (const f of Object.values(storyFiles(told!.painting))) expect(existsSync(`public${f}`), f).toBe(true);
  });
  it("shows no picture when the story is hidden or is about something else", () => {
    expect(paintedStory([story("Peregrine falcons nest on the tower.")])).toBeNull();
    expect(paintedStory([story("A Whitley bomber.", { isHidden: true })])).toBeNull();
    expect(paintedStory([])).toBeNull();
  });
});
