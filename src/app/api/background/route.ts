import { NextResponse } from "next/server";
import { generateBackground } from "@/lib/server/tts";
import { resolveKeys, type ClientKeys } from "@/lib/server/keys";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { prompt?: string; landscape?: boolean; keys?: ClientKeys };
  if (!body.prompt) return NextResponse.json({ error: "Missing prompt" }, { status: 400 });
  try {
    return NextResponse.json(await generateBackground(body.prompt.slice(0, 500), resolveKeys(body.keys).fal, Boolean(body.landscape)));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
