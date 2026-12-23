import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OtherStories, ReadMore, StoryText } from "@/components/StoryExtras";
import { storySchema } from "@/lib/validation/schemas";

describe("story extras", () => {
  it("folds the longer text and keeps its paragraphs", () => {
    const html = renderToStaticMarkup(<ReadMore text={"First.\n\nSecond."} />);
    expect(html).toContain("<details");
    expect(html).not.toContain("<details open");
    expect(html).toContain(">First.</p>");
    expect(html).toContain(">Second.</p>");
  });
  it("sets the last prompt apart from the story", () => {
    const html = renderToStaticMarkup(<StoryText body={"Once.\n\nLook for: the floor."} />);
    expect(html).toContain(">Once.</p>");
    expect(html).toContain(">Look for</h2>");
    expect(html).toContain(">The floor.</p>");
  });
  it("leaves a story without a prompt as it is", () => {
    const html = renderToStaticMarkup(<StoryText body={"Look for: this is not the end.\n\nThe end."} />);
    expect(html).not.toContain("<h2");
    expect(html).toContain(">Look for: this is not the end.</p>");
  });
  it("shows nothing when there is nothing more to say", () => {
    expect(renderToStaticMarkup(<ReadMore />)).toBe("");
    expect(renderToStaticMarkup(<ReadMore text={"\n\n"} />)).toBe("");
    expect(renderToStaticMarkup(<OtherStories stories={[]} />)).toBe("");
  });
  it("links every other story at the post", () => {
    const html = renderToStaticMarkup(
      <OtherStories stories={[{ id: "a", title: "A", summary: "s", category: "nature" }, { id: "b", title: "B", summary: "s", category: "legend" }]} />
    );
    expect(html).toContain("More stories here");
    expect(html).toContain('href="/story/a"');
    expect(html).toContain('href="/story/b"');
  });
  it("keeps the longer text when a story is saved", () => {
    const saved = storySchema.parse({ title: "t", summary: "s", body: "b", more: "m", category: "history" });
    expect(saved.more).toBe("m");
  });
});
