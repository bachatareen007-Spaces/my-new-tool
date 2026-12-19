import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Project } from "../types";
import { OUT_DIR, ensureDirs } from "./media";

export interface RenderJob {
  id: string;
  status: "bundling" | "rendering" | "done" | "error";
  progress: number;
  renderedFrames: number;
  totalFrames: number;
  startedAt: number;
  finishedAt?: number;
  error?: string;
  file?: string;
}

type Store = { jobs: Map<string, RenderJob>; bundle?: { url: string; stamp: number }; active?: string };
const g = globalThis as unknown as { __shortsRender?: Store };
const store: Store = (g.__shortsRender ??= { jobs: new Map() });

export const getJob = (id: string) => store.jobs.get(id);

async function newestMtime(dir: string): Promise<number> {
  let max = 0;
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) max = Math.max(max, await newestMtime(p));
    else max = Math.max(max, (await fs.stat(p)).mtimeMs);
  }
  return max;
}

async function getBundle(onProgress: (p: number) => void) {
  const root = process.cwd();
  const stamp = Math.max(await newestMtime(path.join(root, "src", "remotion")), await newestMtime(path.join(root, "src", "lib")));
  if (store.bundle && store.bundle.stamp === stamp) return store.bundle.url;
  const { bundle } = await import("@remotion/bundler");
  const url = await bundle({
    entryPoint: path.join(root, "src", "remotion", "index.ts"),
    publicDir: path.join(root, "public"),
    onProgress: (p) => onProgress(p / 100),
  });
  store.bundle = { url, stamp };
  return url;
}

/** Media served by this Next app is referenced as /api/media/...; headless Chrome needs absolute URLs. */
function absolutize(project: Project, origin: string): Project {
  const abs = (u?: string) => (u && u.startsWith("/") ? `${origin}${u}` : u);
  return { ...project, scenes: project.scenes.map((s) => ({ ...s, audioUrl: abs(s.audioUrl), backgroundUrl: abs(s.backgroundUrl) })) };
}

export function startRender(project: Project, origin: string): RenderJob {
  if (store.active) {
    const running = store.jobs.get(store.active);
    if (running && (running.status === "bundling" || running.status === "rendering")) return running;
  }
  const id = `r${Date.now().toString(36)}`;
  const job: RenderJob = { id, status: "bundling", progress: 0, renderedFrames: 0, totalFrames: 0, startedAt: Date.now() };
  store.jobs.set(id, job);
  store.active = id;

  (async () => {
    try {
      await ensureDirs();
      const serveUrl = await getBundle((p) => (job.progress = p * 0.1));
      const { renderMedia, selectComposition } = await import("@remotion/renderer");
      const inputProps = { project: absolutize(project, origin) };
      const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE || null;
      const composition = await selectComposition({ serveUrl, id: "StickFigureShort", inputProps, browserExecutable });
      job.status = "rendering";
      job.totalFrames = composition.durationInFrames;
      const file = path.join(OUT_DIR, "video.mp4");
      await renderMedia({
        composition,
        serveUrl,
        codec: "h264",
        outputLocation: file,
        inputProps,
        browserExecutable,
        imageFormat: "jpeg",
        jpegQuality: 90,
        overwrite: true,
        onProgress: ({ progress, renderedFrames }) => {
          job.progress = 0.1 + progress * 0.9;
          job.renderedFrames = renderedFrames;
        },
      });
      job.status = "done";
      job.progress = 1;
      job.file = file;
      job.finishedAt = Date.now();
    } catch (e) {
      job.status = "error";
      job.error = (e as Error).message;
      job.finishedAt = Date.now();
      console.error("[render]", e);
    }
  })();

  return job;
}
