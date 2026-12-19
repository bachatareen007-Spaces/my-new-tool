// Style Blueprint Analyzer: turns a reference transcript (fetched or pasted)
// into pacing, hook style, beat timing and visual cues. Shared by server + client.
import type { StyleProfile } from "./types";

export interface Segment {
  text: string;
  offset: number; // seconds
  duration: number; // seconds
}

export interface BeatSlice {
  beat: number;
  from: number;
  to: number;
  text: string;
}

export interface StyleBlueprint extends StyleProfile {
  beats: BeatSlice[];
  estimatedTiming: boolean;
}

export const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

const toSec = (t: string) => {
  const parts = t.replace(",", ".").split(":").map(parseFloat);
  return parts.reduce((acc, p) => acc * 60 + p, 0);
};

/** WebVTT or SRT captions. */
export function parseCaptionFile(text: string): Segment[] {
  const out: Segment[] = [];
  let last = "";
  for (const block of text.replace(/\r/g, "").split(/\n\n+/)) {
    const m = block.match(/((?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3})/);
    if (!m) continue;
    const lines = block.split("\n");
    const idx = lines.findIndex((l) => l.includes("-->"));
    const body = decodeEntities(lines.slice(idx + 1).join(" ").replace(/<[^>]+>/g, ""));
    if (!body || body === last) continue;
    last = body;
    out.push({ text: body, offset: toSec(m[1]), duration: Math.max(0.1, toSec(m[2]) - toSec(m[1])) });
  }
  return out;
}

const TS_LINE = /^\s*[[(]?((?:\d{1,2}:)?\d{1,2}:\d{2})(?:[.,]\d+)?[\])]?\s*[-–—:|]?\s*(.*)$/;

/**
 * Pasted reference text in any common shape:
 *  - .vtt / .srt captions
 *  - YouTube "Show transcript" copy (timestamp lines, with the text on the same or the next line)
 *  - a description with chapter lines ("0:00 Intro")
 *  - plain prose (timing is estimated at 170 wpm)
 */
export function parsePastedReference(raw: string): { segments: Segment[]; estimatedTiming: boolean } {
  const text = raw.replace(/\r/g, "").trim();
  if (!text) return { segments: [], estimatedTiming: true };
  if (text.includes("-->")) {
    const segs = parseCaptionFile(text);
    if (segs.length) return { segments: segs, estimatedTiming: false };
  }

  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const stamped: { t: number; text: string }[] = [];
  let pending: number | null = null;
  let stampedCount = 0;
  for (const line of lines) {
    const m = line.match(TS_LINE);
    if (m && /\d:\d{2}/.test(m[1])) {
      stampedCount++;
      if (m[2]) stamped.push({ t: toSec(m[1]), text: decodeEntities(m[2]) });
      else pending = toSec(m[1]);
    } else if (pending !== null) {
      stamped.push({ t: pending, text: decodeEntities(line) });
      pending = null;
    } else if (stamped.length) {
      stamped[stamped.length - 1].text += ` ${decodeEntities(line)}`;
    }
  }
  if (stampedCount >= 3 && stampedCount >= lines.length * 0.3) {
    const segs = stamped.map((s, i) => ({ text: s.text, offset: s.t, duration: Math.max(0.5, (stamped[i + 1]?.t ?? s.t + s.text.split(/\s+/).length / 2.8) - s.t) }));
    return { segments: segs, estimatedTiming: false };
  }

  // Plain prose: one segment per sentence, timed at a typical narration pace.
  const sentences = text
    .replace(/#\w+/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => decodeEntities(s))
    .filter((s) => s.split(/\s+/).length >= 2);
  let t = 0;
  const segments = sentences.map((s) => {
    const d = s.split(/\s+/).length / (170 / 60);
    const seg = { text: s, offset: t, duration: d };
    t += d;
    return seg;
  });
  return { segments, estimatedTiming: true };
}

function hookStyleOf(hook: string): string {
  const h = hook.toLowerCase();
  if (/\?/.test(hook.slice(0, 140))) return "opens with a question";
  if (/^\W*(\d|one|two|three|a thousand|a million)/.test(h) || /\b\d[\d,.]*\b/.test(h.slice(0, 80))) return "leads with a striking number";
  if (/\b(you|your)\b/.test(h.slice(0, 80))) return "talks straight to the viewer";
  if (/\b(but|instead|until|except)\b/.test(h)) return "sets up a twist / contradiction";
  if (/\b(in \d{4}|years ago|back in|once)\b/.test(h)) return "starts as a story in the past";
  if (/\b(this|these|that)\b/.test(h.slice(0, 30))) return "points at a strange object (\"this is…\")";
  return "plain statement hook";
}

const CUE_RULES: [RegExp, string][] = [
  [/\b\d[\d,.]*\s*(%|percent|degrees|°|miles|km|tons?|times|x)\b/gi, "big numbers / units on screen"],
  [/\b(vs\.?|versus|instead of|compared|than|on the other hand)\b/gi, "side-by-side comparisons"],
  [/\b(heat|hot|cold|freez\w*|temperature|expand\w*|shrink\w*)\b/gi, "heat / cold overlays"],
  [/\b(force|pressure|weight|load|stress|strain|push\w*|pull\w*)\b/gi, "force arrows / stress meters"],
  [/\b(crack\w*|break\w*|snap\w*|explod\w*|collaps\w*|leak\w*|fail\w*)\b/gi, "failure moments (cracks, bursts)"],
  [/\b(laugh\w*|mock\w*|crazy|stupid|ridiculous|doubt\w*)\b/gi, "mockery / reaction shots"],
  [/\b(imagine|picture|look at|watch|see how|here's)\b/gi, "direct visual call-outs"],
  [/\b(engineer\w*|design\w*|blueprint|plan)\b/gi, "blueprints / design reveals"],
  [/\b(wind|sway\w*|earthquake|vibrat\w*|wave\w*)\b/gi, "motion / sway diagrams"],
];

export function analyzeSegments(segments: Segment[], source: string, estimatedTiming = false): StyleBlueprint {
  const text = segments.map((s) => s.text).join(" ");
  const words = text.split(/\s+/).filter(Boolean);
  const last = segments[segments.length - 1];
  const totalSeconds = last ? last.offset + last.duration : 0;
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);
  const wpm = totalSeconds > 0 && !estimatedTiming ? (words.length / totalSeconds) * 60 : 170;
  const avgSentenceWords = sentences.length > 1 ? words.length / sentences.length : Math.min(14, words.length / Math.max(1, segments.length / 2));
  const questions = (text.match(/\?/g) ?? []).length;
  const hookText = segments
    .filter((s) => s.offset < 15)
    .map((s) => s.text)
    .join(" ") || sentences.slice(0, 2).join(" ");

  const cuts = [0, 0.125, 0.29, 0.54, 0.83, 1];
  const beats = [1, 2, 3, 4, 5].map((b) => {
    const from = cuts[b - 1] * totalSeconds;
    const to = cuts[b] * totalSeconds;
    return {
      beat: b,
      from: Math.round(from),
      to: Math.round(to),
      text: segments
        .filter((s) => s.offset >= from && s.offset < to)
        .map((s) => s.text)
        .join(" "),
    };
  });

  const cueCounts = CUE_RULES.map(([re, label]) => ({ label, n: (text.match(re) ?? []).length })).filter((c) => c.n > 0);
  cueCounts.sort((a, b) => b.n - a.n);
  const visualCues = cueCounts.slice(0, 6).map((c) => `${c.label} (${c.n}×)`);

  const notes: string[] = [];
  if (estimatedTiming) notes.push("timing estimated from pasted text");
  if (wpm > 185) notes.push("very fast narration");
  else if (wpm < 150) notes.push("measured, slower narration");
  if (questions / Math.max(1, sentences.length) > 0.15) notes.push("frequent rhetorical questions");
  if (avgSentenceWords < 9) notes.push("short punchy sentences");
  if (!estimatedTiming && totalSeconds > 0 && totalSeconds <= 70) notes.push("tight sub-70s runtime");

  return {
    source,
    wordsPerMinute: Math.round(wpm),
    avgSentenceWords: Math.round(avgSentenceWords * 10) / 10,
    hookText: hookText.slice(0, 600),
    hookStyle: hookStyleOf(hookText),
    questionRate: sentences.length ? Math.round((questions / sentences.length) * 100) / 100 : 0,
    totalSeconds: Math.round(totalSeconds),
    notes,
    visualCues,
    beats,
    estimatedTiming,
  };
}
