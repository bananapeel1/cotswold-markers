/**
 * Words for the home page that looks like the posters. Facts come from
 * launch.ts (dates, distances) and the checked pilot stories
 * (pilot/stories-2026-12/rewrites.md). Same rules as launch.ts: no
 * organisations named, no exact plate locations, nothing promised for the
 * whole Way beyond "later in 2027".
 */
import { DEMO_PAGE, DEMO_PLACES, OPENS, type Moment } from "./launch";

/** The trailtap.uk mailbox, as on /partners. */
export const POSTER_EMAIL = "info@trailtap.uk";

const AUDIO = "https://storage.googleapis.com/thecotswoldsway-2c218.firebasestorage.app/audio/stories/2026-12/";
const cafe = DEMO_PLACES.food[0];
const loo = DEMO_PLACES.wc[0];
const village = DEMO_PAGE.next[1];
export const GRID_REF = "SP 114 362";

/** What flies out of the plate: picture, then left, top and width in per cent of the scene. */
export type Bit = [name: string, left: number, top: number, width: number];
export const FLYING: { tall: Bit[]; wide: Bit[] } = {
  tall: [["i-pot", 22, 35, 36], ["i-cup", 66, 33.5, 22], ["i-cake", 1, 43, 20], ["i-cup", -2, 34, 18], ["i-cake", 82, 41, 15]],
  wide: [["i-pot", 51, 9, 13.5], ["i-cup", 66, 5, 10], ["i-cake", 51, 33, 7.5], ["i-cup", 90, 8, 8.5], ["i-cake", 89, 30, 8]],
};

/**
 * The real Broadway Tower page, photographed by scripts/shoot-marker-page.mjs.
 * `top` is where each part starts on it, in the page's own pixels at 390 wide.
 */
export const TOUR = {
  src: "/launch/poster/marker-page.webp",
  w: 390,
  h: 3670,
  parts: [
    { name: "What\u2019s near", top: 815, say: "Food, water, shops, a bed for the night and the nearest toilets, each with how far it is." },
    { name: "The story", top: 1345, say: "What happened where you\u2019re standing. Read it, or press Listen and keep walking." },
    { name: "What\u2019s next", top: 1805, say: "The next three posts: how far, how long, and what you\u2019ll find there." },
    { name: "Photo challenge", top: 2235, say: "Take the same view in every season. Some posts are still waiting for their first picture." },
    { name: "Look out for", top: 2490, say: "The views and wildlife worth stopping for, and the months to see them." },
    { name: "Badges", top: 3080, say: "Every post you tap counts towards your walk, and earns badges as you go." },
  ],
} as const;

/** One tap at Broadway Tower, on a wet day. */
export const RAIN = [
  { ask: "Where\u2019s the nearest caf\u00e9?", tell: cafe.dist, more: cafe.name },
  { ask: "And a toilet?", tell: loo.dist, more: "At Tower Barn, with opening times" },
  { ask: "Somewhere to fill my bottle?", tell: DEMO_PLACES.water[0].dist, more: DEMO_PLACES.water[0].name },
  { ask: "How far to the next village?", tell: "mi" in village ? village.mi.replace(" mi", " miles") : "", more: "Broadway, about 35 minutes, 207 metres lower" },
  { ask: "What if something goes wrong?", tell: GRID_REF, more: "Your grid reference, ready to read out to 999" },
];

/** Along the long painting: `x` is where the post stands, in the painting's own pixels. */
export const WALK_WIDTH = 8400;
export const WALK: { x: number; where: string; title: string; text: string; audio: string }[] = [
  { x: 940, where: "Chipping Campden", title: "The hall that nearly went to America", text: "In the 1940s it was about to be sold to a buyer there. The town raised the money and bought it first.", audio: `${AUDIO}story-market-hall.mp3` },
  { x: 1840, where: "Dover’s Hill", title: "Kick him in the shins", text: "Since about 1612. You’re allowed to stuff straw down your trousers.", audio: `${AUDIO}story-dovers-olimpicks.mp3` },
  { x: 2690, where: "Fish Hill", title: "The hill with no fish", text: "There isn’t any water, either.", audio: `${AUDIO}story-fish-hill-coaching.mp3` },
  { x: 3390, where: "Broadway Tower", title: "The bath on the roof", text: "William Morris had to wash up there. The wind took his soap.", audio: `${AUDIO}story-broadway-tower.mp3` },
  { x: 4240, where: "Broadway", title: "A few minutes every evening", text: "Sargent began his picture of the paper lanterns in a garden on the Green.", audio: `${AUDIO}story-broadway-village.mp3` },
  { x: 4890, where: "Snowshill", title: "Planted on hands and knees", text: "They put in a few hundred lavender plants in 1999. There are about 250,000 now.", audio: `${AUDIO}story-snowshill-lavender.mp3` },
  { x: 5370, where: "Stanway", title: "Three hundred feet and ten and a quarter inches", text: "That’s the fountain. There’s no pump.", audio: `${AUDIO}story-stanway.mp3` },
  { x: 5990, where: "Hailes Abbey", title: "The woman who cried at Hailes", text: "The monks were so impressed that they asked her in. She told them off for swearing.", audio: `${AUDIO}story-hailes-holy-blood.mp3` },
  { x: 6900, where: "Sudeley Castle", title: "Mrs Cox and the King", text: "In 1788 George III fell down the stairs here. Mrs Cox was underneath.", audio: `${AUDIO}story-sudeley.mp3` },
  { x: 7560, where: "Belas Knap", title: "The door that goes nowhere", text: "A tomb with a front door. It’s a fake.", audio: `${AUDIO}story-belas-knap-barrow.mp3` },
  { x: 8290, where: "Cleeve Hill", title: "The first Gold Cup", text: "It was run up here in 1819, before the races moved to the bottom of the hill.", audio: `${AUDIO}story-cleeve-hill-races.mp3` },
];

export const QUESTIONS_ASKED: { ask: string; tell: string }[] = [
  { ask: "Will my phone do it?", tell: "If it has a camera and the internet, yes. Tapping works on an iPhone XS, XR or newer, and on Android phones with NFC switched on. Everyone else can use the square code." },
  { ask: "What if there’s no signal?", tell: "The first page needs some. Once it’s open you can save the posts ahead to your phone, and those open without it." },
  { ask: "What does it cost?", tell: "Nothing, and you don’t need an account. Local businesses can pay for a card, and that’s how we plan to keep it free." },
  { ask: "Do I have to walk all 102 miles?", tell: "No. Each post makes sense by itself, so one is plenty." },
  { ask: "Can I listen instead of reading?", tell: "Yes. Every story on the first stretch is read aloud, and most take about a minute." },
  { ask: "What do you know about me?", tell: "Very little. If you haven’t signed in, taps are anonymous. We never sell personal data." },
];

export { PROMISES as PLATE_PROMISES } from "./launch";

/** What the page says that changes on 1 March, and again once the whole Way is open. */
export function posterCopy(moment: Moment) {
  const before = moment === "before";
  const whole = moment === "whole";
  return {
    foot: before ? "On the Cotswold Way from 1 March 2027." : whole ? "Fifty posts, from Chipping Campden to Bath." : "Twenty posts, open now on the Cotswold Way.",
    cta: whole ? "Keep in touch" : "Tell me when",
    /** What "Tell me when" means once the first posts are already open. */
    ctaFull: before ? "Tell me when it opens" : whole ? "Keep in touch" : "Tell me when the rest opens",
    meanwhile: before ? "You needn’t wait for March." : "Before you set off",
    pickDay: before
      ? "The first posts open on 1 March. The lavender comes later."
      : whole
        ? "The posts are open all the way from Chipping Campden to Bath."
        : "The first posts are open, from Chipping Campden to Cleeve Hill.",
    join: before ? "Come and tap the first one." : whole ? "Hear what’s new." : "There are eighty miles to go.",
  };
}

export const OPENING_DAY = OPENS.firstStretch;
