// Builds src/data/rain-gauges.json: the Environment Agency rain gauges around
// the Cotswold Way. Shipped with the app because their list can take 10 s to
// answer and hardly ever changes. Run again if gauges stop reporting.
//
//   node scripts/build-rain-gauges.mjs
import { writeFile } from "node:fs/promises";
import path from "node:path";

const url = "https://environment.data.gov.uk/flood-monitoring/id/stations?parameter=rainfall&lat=51.72&long=-2.12&dist=48";
const res = await fetch(url, { signal: AbortSignal.timeout(40_000) });
if (!res.ok) throw new Error(`Gauge list: ${res.status}`);
const gauges = (await res.json()).items
  .filter((g) => /^[\w-]+$/.test(g.notation) && typeof g.lat === "number" && typeof g.long === "number")
  .map(({ notation, lat, long }) => ({ notation, lat, long }));
if (gauges.length < 30) throw new Error(`Only ${gauges.length} gauges: not saving`);
await writeFile(
  path.resolve(import.meta.dirname, "../src/data/rain-gauges.json"),
  `[\n${gauges.map((g) => `  ${JSON.stringify(g)}`).join(",\n")}\n]\n`
);
console.log(`${gauges.length} gauges`);
