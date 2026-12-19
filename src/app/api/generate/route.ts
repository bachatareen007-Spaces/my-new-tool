import { NextResponse } from "next/server";
import { fallbackProject } from "@/lib/fallback";
import { generateWithLLM } from "@/lib/server/llm";
import { resolveKeys, type ClientKeys } from "@/lib/server/keys";
import type { StyleProfile, ThemeName, VideoFormat } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

interface Body {
  topic?: string;
  format?: VideoFormat;
  theme?: ThemeName;
  style?: StyleProfile;
  keys?: ClientKeys;
  mode?: "auto" | "fallback";
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const topic = (body.topic ?? "").trim();
  if (topic.length < 5) return NextResponse.json({ error: "Enter a topic or story premise first." }, { status: 400 });
  const input = { topic: topic.slice(0, 4000), format: body.format ?? "vertical", theme: body.theme ?? "whiteboard", style: body.style };
  const keys = resolveKeys(body.keys);

  if (body.mode !== "fallback" && (keys.anthropic || keys.openai)) {
    try {
      const { project, provider } = await generateWithLLM(input, keys);
      return NextResponse.json({ project, provider });
    } catch (e) {
      const project = fallbackProject(input);
      return NextResponse.json({ project, provider: "fallback", warning: `AI generation failed (${(e as Error).message}). Used the Zero-API template instead.` });
    }
  }
  return NextResponse.json({ project: fallbackProject(input), provider: "fallback" });
}
