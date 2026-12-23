import type { Files } from "@/lib/paintEngine";
import type { Story } from "@/data/types";

/** Scenes from the stories, painted: what a walker can't see from the post any more. */

export interface StoryPainting {
  /** File name in the folder below, without -ink, -mask or -colour. */
  art: string;
  when: string;
  alt: string;
  /** What is known and what is imagined, in a sentence. */
  note: string;
  /** Words the story must contain. Stories get rewritten in /admin, and a picture of something else is worse than none. */
  about: string;
}

const PAINTED: Record<string, StoryPainting> = {
  "story-broadway-falcons": {
    art: "broadway-bomber",
    when: "2 June 1943",
    alt: "Ink and watercolour picture: two Royal Observer Corps men look up from their post as a Whitley bomber passes in cloud beside Broadway Tower",
    note: "Painted from accounts of that day. How it looked is imagined.",
    about: "Whitley",
  },
};

// Phones keep these, so repainting means a new folder: v2, v3…
const DIR = "/images/stories/v1";
export const storyFiles = ({ art }: StoryPainting): Files => ({
  ink: `${DIR}/${art}-ink.webp`, mask: `${DIR}/${art}-mask.webp`, colour: `${DIR}/${art}-colour.webp`,
});

export function paintedStory(stories: Story[]): { story: Story; painting: StoryPainting } | null {
  for (const story of stories) {
    const painting = PAINTED[story.id];
    if (painting && !story.isHidden && story.body.includes(painting.about)) return { story, painting };
  }
  return null;
}
