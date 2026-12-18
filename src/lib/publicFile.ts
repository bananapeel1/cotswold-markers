import { readFile } from "fs/promises";
import path from "path";

/**
 * Reads a file shipped in /public, e.g. "data/markers.json".
 *
 * On Node (local dev) it's read from disk. Worker runtimes (Spacefast)
 * serve /public as static assets and have no copy on the function's
 * filesystem, so files under public/data are also embedded into the server
 * bundle at build time (scripts/generate-public-data.mjs) and read from there.
 */
export async function readPublicFile(relPath: string): Promise<string> {
  const clean = relPath.replace(/^\/+/, "");
  try {
    return await readFile(path.join(process.cwd(), "public", clean), "utf-8");
  } catch (e) {
    const { publicData } = await import("@/generated/publicData");
    const embedded = publicData[clean];
    if (embedded !== undefined) return embedded;
    throw new Error(`public/${clean} is not on disk (${(e as Error).message}) or embedded in the build`);
  }
}
