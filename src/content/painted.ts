/**
 * Words and pictures for the painted home page. The pictures come from the
 * launch films (pilot/launch-film/web-art.mjs draws them, web-pack.mjs packs
 * them) and from the marker paintings. Answers are the checked ones in
 * launch.ts; Fish Hill and the Broadway garden are as told in the films.
 */
import { DEMO_PAGE, DEMO_PLACES, QUESTIONS } from "./launch";

export interface Picture {
  ink: string;
  mask: string;
  colour: string;
  w: number;
  h: number;
  /** Where the plate is, in per cent of the picture. */
  plate: { x: number; y: number };
  alt: string;
}

const drawn = (name: string, w: number, h: number, x: number, y: number, alt: string): Picture => ({
  ink: `/launch/painted/${name}-ink.webp`,
  mask: `/launch/painted/${name}-mask.webp`,
  colour: `/launch/painted/${name}-colour.webp`,
  w,
  h,
  plate: { x, y },
  alt,
});
const marker = (code: string, alt: string): Picture => ({
  ink: `/images/paint/v1/${code}-ink.webp`,
  mask: `/images/paint/v1/${code}-mask.webp`,
  colour: `/images/paint/v1/${code}-summer.webp`,
  w: 1200,
  h: 800,
  plate: { x: 31, y: 74 },
  alt,
});

export const HERO = {
  wide: {
    wall: drawn("wall", 1600, 815, 65.2, 59.2, "A walker at a waymark post beside a garden wall"),
    garden: { ...drawn("garden", 1600, 815, 65.2, 59.2, ""), ink: "/launch/painted/wall-ink.webp" },
  },
  tall: {
    wall: drawn("twall", 860, 1127, 41.4, 68.6, "A walker at a waymark post beside a garden wall"),
    garden: { ...drawn("tgarden", 860, 1127, 41.4, 68.6, ""), ink: "/launch/painted/twall-ink.webp" },
  },
};

const from = (where: string) => {
  const q = QUESTIONS.find((x) => x.where === where)!;
  return { where, question: q.question, answer: q.answer };
};

/** In walking order, Chipping Campden to Cleeve Hill. */
export const STORIES: { where: string; question: string; answer: string; picture: Picture }[] = [
  { ...from("Dover's Hill"), picture: drawn("dover", 1200, 783, 8.6, 71, "A hilltop crowd in old costume, with tents and two men wrestling") },
  {
    where: "Fish Hill",
    question: "Why is it called Fish Hill?",
    answer: "There are no fish, and there's no river either. Nobody's quite sure why.",
    picture: drawn("fish", 860, 1127, 78, 66, "A walker at a post in the woods, with bright fish swimming between the trees"),
  },
  { ...from("Broadway Tower"), picture: marker("CW04", "Broadway Tower on its hilltop, a walker looking at it") },
  { ...from("Stanway"), picture: marker("CW07", "A tall fountain in front of the hills") },
  { ...from("Hailes Abbey"), picture: marker("CW08", "The arches of a ruined abbey among trees") },
  { ...from("Belas Knap"), picture: marker("CW11", "A long grass mound with a stone doorway") },
];

const village = DEMO_PAGE.next[1];
/** What the Broadway Tower page answers, straight from that page's own data. */
export const ONE_TAP = [
  { ask: "Where's the nearest café?", tell: DEMO_PLACES.food[0].dist, more: DEMO_PLACES.food[0].name },
  { ask: "And a toilet?", tell: DEMO_PLACES.wc[0].dist, more: "At Tower Barn, with opening times" },
  { ask: "Somewhere to fill my bottle?", tell: DEMO_PLACES.water[0].dist, more: DEMO_PLACES.water[0].name },
  {
    ask: "How far to the next village?",
    tell: "mi" in village ? village.mi.replace(" mi", " miles") : "",
    more: "Broadway, about 35 minutes, 207 metres lower",
  },
  { ask: "What if something goes wrong?", tell: "SP 114 362", more: "Your grid reference, ready to read out to 999" },
];

/**
 * The real Broadway Tower page, photographed by scripts/shoot-marker-page.mjs.
 * `top` is where each part starts on it, in the page's own pixels at 390 wide.
 */
export const MARKER_PAGE = {
  src: "/launch/painted/marker-page.webp",
  w: 390,
  h: 3714,
  parts: [
    { name: "What\u2019s near", top: 815, say: "Food, water, shops, a place to stay and the nearest toilets, each with how far it is. When it rains, shelter comes first." },
    { name: "The story", top: 1355, say: "What happened where you\u2019re standing, short enough to read on your feet." },
    { name: "What\u2019s next", top: 1845, say: "The next three posts: how far, how long, and what you\u2019ll find there." },
    { name: "Photo challenge", top: 2275, say: "Walkers photograph the posts through the seasons. Some are still waiting for their first picture." },
    { name: "Look out for", top: 2530, say: "The views and wildlife worth stopping for, and the months to see them." },
    { name: "Badges", top: 2985, say: "Every post you tap counts towards your walk, and earns badges as you go." },
  ],
} as const;
