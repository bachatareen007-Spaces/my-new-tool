import { promises as fs } from "node:fs";
import path from "node:path";
import { MIME, safeMediaPath } from "@/lib/server/media";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const file = safeMediaPath(name);
  if (!file) return new Response("Bad name", { status: 400 });
  let buf: Buffer;
  try {
    buf = await fs.readFile(file);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const type = MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.get("range");
  const m = range?.match(/bytes=(\d*)-(\d*)/);
  if (m) {
    const start = m[1] ? parseInt(m[1]) : 0;
    const end = m[2] ? Math.min(parseInt(m[2]), buf.length - 1) : buf.length - 1;
    return new Response(new Uint8Array(buf.subarray(start, end + 1)), {
      status: 206,
      headers: { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${buf.length}`, "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": String(buf.length), "Cache-Control": "public, max-age=31536000, immutable" } });
}
