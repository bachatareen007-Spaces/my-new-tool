import { NextResponse } from "next/server";
import { getJob, startRender } from "@/lib/server/render";
import { normalizeProject } from "@/lib/normalize";

export const runtime = "nodejs";
export const maxDuration = 800;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { project?: unknown };
  if (!body.project) return NextResponse.json({ error: "Missing project" }, { status: 400 });
  const project = normalizeProject(body.project);
  if (!project.scenes.length) return NextResponse.json({ error: "Project has no scenes" }, { status: 400 });
  const origin = new URL(req.url).origin;
  return NextResponse.json(startRender(project, origin));
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  const job = id ? getJob(id) : undefined;
  if (!job) return NextResponse.json({ error: "Unknown render job" }, { status: 404 });
  return NextResponse.json(job);
}
