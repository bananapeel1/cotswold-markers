/** The drawing in "Your next leg": sky colours, the hill's outline and time along the path. Pure functions. */

type RGB = [number, number, number];

export interface Sky {
  top: string;
  low: string;
  /** Hills further on, and the hill itself. */
  far: string;
  hill: string;
  base: string;
}

/**
 * Colours by the sun's height in degrees, so the sky is right for the moment
 * and not picked from "day" or "night". The upper half has to carry words: it
 * stays light until the sun is down, then turns quickly.
 */
const SKIES: [number, Sky][] = [
  [-12, { top: "#0c1631", low: "#2b3a66", far: "#1b2849", hill: "#132a1f", base: "#0a1710" }],
  [-6, { top: "#1a2650", low: "#86628c", far: "#343c68", hill: "#173223", base: "#0c1c13" }],
  [-3, { top: "#333f70", low: "#e08d6f", far: "#575681", hill: "#1b3a24", base: "#0e2115" }],
  [-2.4, { top: "#a9b6d6", low: "#ffb987", far: "#8d86a3", hill: "#214421", base: "#112818" }],
  [2, { top: "#b5cde0", low: "#ffd09a", far: "#a3a5ab", hill: "#28501f", base: "#15301a" }],
  [9, { top: "#b3d6e8", low: "#fdebc6", far: "#a5bdb0", hill: "#2f5f27", base: "#17391a" }],
  [30, { top: "#9fd0ea", low: "#eaf5ec", far: "#a2c6ad", hill: "#356a2b", base: "#194019" }],
];

const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;

/** A colour part of the way from one to another. */
export function mixAt(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

export function skyAt(altitude: number): Sky {
  const i = SKIES.findIndex(([a]) => altitude < a);
  if (i === 0) return SKIES[0][1];
  if (i < 0) return SKIES[SKIES.length - 1][1];
  const [[a, from], [b, to]] = [SKIES[i - 1], SKIES[i]];
  const t = (altitude - a) / (b - a);
  const mix = (k: keyof Sky) => mixAt(from[k], to[k], t);
  return { top: mix("top"), low: mix("low"), far: mix("far"), hill: mix("hill"), base: mix("base") };
}

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The words sit where the sky has gone no further than this from its top colour to its low one. */
export const WORDS = 0.2;

/** Dark or light words, whichever reads better on the upper sky. */
export function inkOn(sky: Sky): string {
  const behind = [sky.top, mixAt(sky.top, sky.low, WORDS)];
  const worst = (ink: string) => Math.min(...behind.map((c) => contrast(ink, c)));
  return worst("#ffffff") > worst("#0b1a10") ? "#ffffff" : "#0b1a10";
}

/** Share of the walking time used after a share of the distance: climbs take longer. */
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

/** Height at a share of the distance, on a smooth curve through the steps. */
export function heightAlong(shape: number[]): (f: number) => number {
  const last = shape.length - 1;
  const at = (i: number) => shape[Math.min(last, Math.max(0, i))];
  return (f) => {
    const x = Math.min(1, Math.max(0, f)) * last;
    const i = Math.min(last - 1, Math.floor(x));
    const t = x - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  };
}
