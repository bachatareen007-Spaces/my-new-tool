import "server-only";
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { StyleProfile } from "../types";

export interface Segment {
  text: string;
  offset: number; // seconds
  duration: number; // seconds
}

export function videoIdFrom(url: string) {
  const m = url.match(/(?:v=|\/shorts\/|youtu\.be\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(url.trim())) return url.trim();
  return null;
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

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

function parseVtt(vtt: string): Segment[] {
  const out: Segment[] = [];
  const toSec = (t: string) => {
    const [h, m, s] = t.split(":");
    return parseInt(h) * 3600 + parseInt(m) * 60 + parseFloat(s);
  };
  const blocks = vtt.split(/\n\n+/);
  let lastText = "";
  for (const b of blocks) {
    const m = b.match(/(\d{2}:\d{2}:\d{2}\.\d{3}) --> (\d{2}:\d{2}:\d{2}\.\d{3})/);
    if (!m) continue;
    const text = decode(
      b
        .split("\n")
        .slice(1)
        .join(" ")
        .replace(/<[^>]+>/g, ""),
    );
    if (!text || text === lastText) continue;
    lastText = text;
    out.push({ text, offset: toSec(m[1]), duration: toSec(m[2]) - toSec(m[1]) });
  }
  return out;
}

/** yt-dlp fallback (needs yt-dlp on PATH). */
async function viaYtDlp(url: string): Promise<Segment[]> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ytsub-"));
  try {
    await run("yt-dlp", ["--skip-download", "--write-auto-subs", "--write-subs", "--sub-langs", "en.*", "--sub-format", "vtt", "-o", "sub", url], dir);
    const file = (await fs.readdir(dir)).find((f) => f.endsWith(".vtt"));
    if (!file) throw new Error("yt-dlp found no English subtitles");
    return parseVtt(await fs.readFile(path.join(dir, file), "utf8"));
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

/** Pacing / structure analysis used to steer script generation. */
export function analyzeTranscript(segments: Segment[], source: string): StyleProfile & { beats: { beat: number; from: number; to: number; text: string }[] } {
  const text = segments.map((s) => s.text).join(" ");
  const words = text.split(/\s+/).filter(Boolean);
  const last = segments[segments.length - 1];
  const totalSeconds = last ? last.offset + last.duration : 0;
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);
  const wpm = totalSeconds > 0 ? (words.length / totalSeconds) * 60 : 175;
  const avgSentenceWords = sentences.length > 1 ? words.length / sentences.length : Math.min(14, words.length / Math.max(1, segments.length / 2));
  const questions = (text.match(/\?/g) ?? []).length;
  const hookText = segments
    .filter((s) => s.offset < 15)
    .map((s) => s.text)
    .join(" ");
  const cuts = [0, 0.125, 0.29, 0.54, 0.83, 1];
  const beats = [1, 2, 3, 4, 5].map((b) => {
    const from = cuts[b - 1] * totalSeconds;
    const to = cuts[b] * totalSeconds;
    return { beat: b, from, to, text: segments.filter((s) => s.offset >= from && s.offset < to).map((s) => s.text).join(" ") };
  });
  const notes: string[] = [];
  if (wpm > 185) notes.push("very fast narration");
  else if (wpm < 150) notes.push("measured, slower narration");
  if (questions / Math.max(1, sentences.length) > 0.15) notes.push("frequent rhetorical questions");
  if (/\byou\b/i.test(hookText)) notes.push("hook speaks directly to the viewer");
  if (/\d/.test(hookText)) notes.push("hook leads with a number");
  if (totalSeconds <= 70) notes.push("tight sub-70s runtime");
  return {
    source,
    wordsPerMinute: Math.round(wpm),
    avgSentenceWords: Math.round(avgSentenceWords * 10) / 10,
    hookText: hookText.slice(0, 600),
    questionRate: sentences.length ? Math.round((questions / sentences.length) * 100) / 100 : 0,
    totalSeconds: Math.round(totalSeconds),
    notes,
    beats,
  };
}
