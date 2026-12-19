import type { Project, Scene } from "./types";

export const MIN_SCENE_SEC = 1.5;
export const TRANSITION_FRAMES = 8;

export function dimensionsFor(format: Project["format"]) {
  return format === "landscape" ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
}

export function sceneFrames(scene: Scene, fps: number) {
  return Math.max(Math.round(Math.max(scene.durationSec, MIN_SCENE_SEC) * fps), 1);
}

export function totalFrames(project: Project) {
  return Math.max(
    project.scenes.reduce((sum, s) => sum + sceneFrames(s, project.fps), 0),
    1,
  );
}

/** Start frame of every scene plus the total. */
export function sceneOffsets(project: Project) {
  const starts: number[] = [];
  let acc = 0;
  for (const s of project.scenes) {
    starts.push(acc);
    acc += sceneFrames(s, project.fps);
  }
  return { starts, total: Math.max(acc, 1) };
}

export function sceneIndexAtFrame(project: Project, frame: number) {
  const { starts } = sceneOffsets(project);
  let idx = 0;
  for (let i = 0; i < starts.length; i++) if (frame >= starts[i]) idx = i;
  return idx;
}

export function splitWords(text: string) {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

export interface WordTiming {
  word: string;
  start: number; // frame within the scene
  end: number;
}

/**
 * Spread the narration words over the scene. Longer words and words followed
 * by punctuation get more time, which looks close to real speech rhythm and
 * keeps the caption highlight roughly in sync with TTS audio.
 */
export function wordTimings(text: string, frames: number): WordTiming[] {
  const words = splitWords(text);
  if (!words.length) return [];
  const lead = Math.min(4, Math.floor(frames * 0.05));
  const tail = Math.min(8, Math.floor(frames * 0.08));
  const usable = Math.max(frames - lead - tail, words.length);
  const weights = words.map((w) => {
    let wt = 1 + Math.min(w.replace(/[^\p{L}\p{N}]/gu, "").length, 12) / 6;
    if (/[,;:]$/.test(w)) wt += 0.6;
    if (/[.!?…]$/.test(w)) wt += 1.1;
    return wt;
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  let t = lead;
  return words.map((word, i) => {
    const d = (weights[i] / sum) * usable;
    const res = { word, start: t, end: t + d };
    t += d;
    return res;
  });
}

/** Group word timings into caption chunks of 2–4 words, breaking on punctuation. */
export function captionChunks(timings: WordTiming[], maxWords = 3) {
  const chunks: WordTiming[][] = [];
  let cur: WordTiming[] = [];
  for (const w of timings) {
    cur.push(w);
    const punct = /[.!?,;:…]$/.test(w.word);
    if (cur.length >= maxWords || (punct && cur.length >= 2) || (punct && /[.!?]$/.test(w.word))) {
      chunks.push(cur);
      cur = [];
    }
  }
  if (cur.length) {
    if (cur.length === 1 && chunks.length && chunks[chunks.length - 1].length < 4) {
      chunks[chunks.length - 1].push(cur[0]);
    } else chunks.push(cur);
  }
  return chunks;
}

/** Estimated narration length for a text at a words-per-minute pace. */
export function estimateSeconds(text: string, wpm = 175) {
  const n = splitWords(text).length;
  return Math.max(MIN_SCENE_SEC, Math.round(((n / wpm) * 60 + 0.5) * 10) / 10);
}

export function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function projectSeconds(project: Project) {
  return totalFrames(project) / project.fps;
}
