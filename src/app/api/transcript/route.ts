import { NextResponse } from "next/server";
import { analyzeTranscript, fetchTranscript } from "@/lib/server/transcript";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const { url } = (await req.json().catch(() => ({}))) as { url?: string };
  if (!url) return NextResponse.json({ error: "Paste a YouTube URL" }, { status: 400 });
  try {
    const { segments, method } = await fetchTranscript(url);
    const analysis = analyzeTranscript(segments, url);
    const { beats, ...profile } = analysis;
    return NextResponse.json({ profile, beats, method, segmentCount: segments.length, sample: segments.slice(0, 12).map((s) => s.text).join(" ") });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
