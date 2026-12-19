import { NextResponse } from "next/server";
import { fetchTranscript } from "@/lib/server/transcript";
import { analyzeSegments, parsePastedReference } from "@/lib/style";

export const runtime = "nodejs";
export const maxDuration = 60;

/** POST { url } to fetch a YouTube transcript, or { text } to analyse a pasted transcript / description. */
export async function POST(req: Request) {
  const { url, text } = (await req.json().catch(() => ({}))) as { url?: string; text?: string };
  try {
    if (text && text.trim()) {
      const { segments, estimatedTiming } = parsePastedReference(text.slice(0, 200_000));
      if (segments.length < 2) throw new Error("Paste at least a couple of sentences of transcript or description");
      const blueprint = analyzeSegments(segments, "Pasted reference", estimatedTiming);
      return NextResponse.json({ blueprint, method: estimatedTiming ? "pasted text (estimated timing)" : "pasted timestamps", segmentCount: segments.length });
    }
    if (!url) return NextResponse.json({ error: "Paste a YouTube URL or a transcript" }, { status: 400 });
    const { segments, method } = await fetchTranscript(url);
    return NextResponse.json({ blueprint: analyzeSegments(segments, url), method, segmentCount: segments.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
