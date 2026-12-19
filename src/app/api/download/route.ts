import { promises as fs } from "node:fs";
import path from "node:path";
import { OUT_DIR } from "@/lib/server/media";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const name = (new URL(req.url).searchParams.get("name") || "stick-figure-short").replace(/[^a-z0-9-_]+/gi, "-").slice(0, 80);
  try {
    const buf = await fs.readFile(path.join(OUT_DIR, "video.mp4"));
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": "video/mp4", "Content-Length": String(buf.length), "Content-Disposition": `attachment; filename="${name}.mp4"` },
    });
  } catch {
    return new Response("No video rendered yet", { status: 404 });
  }
}
