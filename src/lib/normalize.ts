import { DEFAULT_AUDIO, ACCESSORIES, ACTIONS, CAMERA_MOVES, DIAGRAMS, EMOTIONS, THEMES, TRANSITIONS, type BeatNumber, type Character, type Project, type Scene } from "./types";
import { uid, HERO_COLOR, RIVAL_COLOR } from "./factory";
import { estimateSeconds } from "./timing";

type AnyRec = Record<string, unknown>;

const pick = <T extends readonly string[]>(list: T, v: unknown, d: T[number]): T[number] => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T[number]) : d);
const num = (v: unknown, d: number, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);

export function normalizeCharacter(raw: unknown, i: number): Character {
  const r = (raw ?? {}) as AnyRec;
  const role = str(r.role);
  const isRival = role === "rival" || (i === 1 && role !== "hero");
  return {
    id: str(r.id) || uid("ch"),
    name: str(r.name, isRival ? "Rival" : "Engineer"),
    x: num(r.x, isRival ? 0.72 : 0.3, 0, 1),
    emotion: pick(EMOTIONS, r.emotion, "confident"),
    action: pick(ACTIONS, r.action, "auto"),
    accessory: pick(ACCESSORIES, r.accessory, isRival ? "tie" : "hardhat"),
    color: /^#[0-9a-f]{3,8}$/i.test(str(r.color)) ? str(r.color) : isRival ? RIVAL_COLOR : HERO_COLOR,
    facing: r.facing === "left" || r.facing === "right" ? r.facing : isRival ? "left" : "right",
    speaking: typeof r.speaking === "boolean" ? r.speaking : i === 0,
  };
}

export function normalizeScene(raw: unknown, i: number, total: number, wpm = 175): Scene {
  const r = (raw ?? {}) as AnyRec;
  const narration = str(r.narration).trim() || "…";
  const labels = Array.isArray(r.diagramLabels) ? r.diagramLabels : [];
  const beatGuess = Math.min(5, Math.max(1, Math.floor((i / Math.max(1, total)) * 5) + 1));
  const chars = Array.isArray(r.characters) ? r.characters.slice(0, 3).map(normalizeCharacter) : [];
  return {
    id: str(r.id) || uid("sc"),
    beat: num(r.beat, beatGuess, 1, 5) as BeatNumber,
    narration,
    durationSec: num(r.durationSec, estimateSeconds(narration, wpm), 1.5, 30),
    headline: str(r.headline) || undefined,
    characters: chars,
    diagram: pick(DIAGRAMS, r.diagram, "none"),
    diagramLabels: [str(labels[0]), str(labels[1])],
    intensity: num(r.intensity, 0.5, 0, 1),
    camera: pick(CAMERA_MOVES, r.camera, "slowZoomIn"),
    zoom: num(r.zoom, 1, 0.6, 2),
    transition: pick(TRANSITIONS, r.transition, "whipPan"),
    audioUrl: str(r.audioUrl) || undefined,
    backgroundUrl: str(r.backgroundUrl) || undefined,
  };
}

export function normalizeProject(raw: unknown, fallback: Partial<Project> = {}): Project {
  const r = (raw ?? {}) as AnyRec;
  const scenesRaw = Array.isArray(r.scenes) ? r.scenes : [];
  const meta = (r.metadata ?? {}) as AnyRec;
  const wpm = fallback.styleProfile?.wordsPerMinute ?? 175;
  return {
    id: str(r.id) || fallback.id || uid("proj"),
    title: str(r.title) || fallback.title || "Untitled Short",
    topic: str(r.topic) || fallback.topic || "",
    format: r.format === "landscape" || r.format === "vertical" ? r.format : fallback.format ?? "vertical",
    theme: pick(THEMES, r.theme, fallback.theme ?? "whiteboard"),
    fps: 30,
    captions: typeof r.captions === "boolean" ? r.captions : true,
    audio: normalizeAudio(r.audio),
    scenes: scenesRaw.slice(0, 40).map((sc, i) => normalizeScene(sc, i, scenesRaw.length, wpm)),
    metadata: {
      title: str(meta.title) || str(r.title) || fallback.title || "Untitled Short",
      description: str(meta.description),
      hashtags: Array.isArray(meta.hashtags) ? meta.hashtags.filter((h): h is string => typeof h === "string").map((h) => (h.startsWith("#") ? h : `#${h}`)).slice(0, 15) : ["#shorts"],
    },
    styleProfile: fallback.styleProfile,
  };
}

/** Pull the first JSON object out of an LLM reply (tolerates ```json fences). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON object in model reply");
  return JSON.parse(body.slice(start, end + 1));
}

export function normalizeAudio(raw: unknown) {
  const a = (raw ?? {}) as AnyRec;
  return {
    sfx: typeof a.sfx === "boolean" ? a.sfx : DEFAULT_AUDIO.sfx,
    sfxVolume: num(a.sfxVolume, DEFAULT_AUDIO.sfxVolume, 0, 1),
    music: typeof a.music === "boolean" ? a.music : DEFAULT_AUDIO.music,
    musicVolume: num(a.musicVolume, DEFAULT_AUDIO.musicVolume, 0, 1),
  };
}
