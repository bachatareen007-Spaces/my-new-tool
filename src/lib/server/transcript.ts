import "server-only";
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { decodeEntities as decode, parseCaptionFile, type Segment } from "../style";

export type { Segment };


export function videoIdFrom(url: string) {
  const m = url.match(/(?:v=|\/shorts\/|youtu\.be\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(url.trim())) return url.trim();
  return null;
}

async function viaPackage(id: string): Promise<Segment[]> {
  const { YoutubeTranscript } = await import("youtube-transcript");
  const items = await YoutubeTranscript.fetchTranscript(id, { lang: "en" }).catch(() => YoutubeTranscript.fetchTranscript(id));
  // The package reports ms for srv3 tracks and seconds for classic ones.
  const ms = items.some((i) => i.offset > 1000 || i.duration > 100);
  return items.map((i) => ({ text: decode(i.text), offset: ms ? i.offset / 1000 : i.offset, duration: ms ? i.duration / 1000 : i.duration }));
}

function run(cmd: string, args: string[], cwd: string) {
  return new Promise<void>((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, stdio: "ignore" });
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`))));
  });
}

/** yt-dlp fallback (needs yt-dlp on PATH). */
async function viaYtDlp(url: string): Promise<Segment[]> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ytsub-"));
  try {
    await run("yt-dlp", ["--skip-download", "--write-auto-subs", "--write-subs", "--sub-langs", "en.*", "--sub-format", "vtt", "-o", "sub", url], dir);
    const file = (await fs.readdir(dir)).find((f) => f.endsWith(".vtt"));
    if (!file) throw new Error("yt-dlp found no English subtitles");
    return parseCaptionFile(await fs.readFile(path.join(dir, file), "utf8"));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

export async function fetchTranscript(url: string): Promise<{ segments: Segment[]; method: string }> {
  const id = videoIdFrom(url);
  if (!id) throw new Error("That doesn't look like a YouTube URL");
  const errors: string[] = [];
  try {
    const segments = await viaPackage(id);
    if (segments.length) return { segments, method: "youtube-transcript" };
  } catch (e) {
    errors.push(`youtube-transcript: ${(e as Error).message}`);
  }
  try {
    const segments = await viaYtDlp(`https://www.youtube.com/watch?v=${id}`);
    if (segments.length) return { segments, method: "yt-dlp" };
  } catch (e) {
    errors.push(`yt-dlp: ${(e as Error).message}`);
  }
  throw new Error(`Could not get a transcript. ${errors.join(" | ")}`);
}

