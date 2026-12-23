import type { NextRequest } from "next/server";
import { getMarkerById } from "@/data/markers";
import { groundNear } from "@/lib/rainfall";

export const dynamic = "force-dynamic";

/** Recent rain near a marker. `ground` is null when no gauge nearby has enough readings. */
export async function GET(request: NextRequest) {
  const markerId = request.nextUrl.searchParams.get("markerId");
  // Only markers we know, so nobody can use this to send requests of their own
  const marker = markerId ? await getMarkerById(markerId) : undefined;
  if (!marker) return Response.json({ error: "Unknown marker" }, { status: 404 });

  try {
    const ground = await groundNear(marker.latitude, marker.longitude);
    return Response.json({ ground }, { headers: { "Cache-Control": "public, max-age=1800" } });
  } catch (e) {
    console.warn("Rainfall read failed:", e);
    return Response.json({ ground: null });
  }
}
