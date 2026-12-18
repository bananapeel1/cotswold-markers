/**
 * True only on the live production site.
 * APP_ENV is set per build target on Spacefast: "production" for Live,
 * "preview" for previews. Unset (local dev, tests) counts as not production.
 */
export const isProduction = () => process.env.APP_ENV === "production";
