/** Names and icons for story categories, the same on the marker page and the story page. */
export const STORY_CATEGORIES: Record<string, { label: string; icon: string }> = {
  history: { label: "History", icon: "castle" },
  nature: { label: "Nature", icon: "eco" },
  legend: { label: "Legend", icon: "auto_awesome" },
  local: { label: "Local", icon: "location_city" },
  geology: { label: "Geology", icon: "terrain" },
  culture: { label: "Culture", icon: "theater_comedy" },
  heritage: { label: "Heritage", icon: "museum" },
  folklore: { label: "Folklore", icon: "candle" },
};

export const storyCategory = (category: string) =>
  STORY_CATEGORIES[category] ?? { label: category, icon: "menu_book" };
