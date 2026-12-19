import { NextResponse } from "next/server";
import { synthesize, type TtsProvider } from "@/lib/server/tts";
import { resolveKeys, type ClientKeys } from "@/lib/server/keys";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { text?: string; provider?: TtsProvider; voice?: string; speed?: number; refAudioUrl?: string; keys?: ClientKeys };
  try {
    const keys = resolveKeys(body.keys);
    const result = await synthesize(
      { text: (body.text ?? "").slice(0, 2000), provider: body.provider ?? "local", voice: body.voice, speed: body.speed, refAudioUrl: body.refAudioUrl },
      keys.fal,
    );
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
