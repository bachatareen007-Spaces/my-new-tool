// Shared data model for the studio UI, the API routes and the Remotion engine.
// Keep this file free of Node / browser specific imports: it is bundled by
// Next.js (client + server) and by Remotion's webpack bundler.

export const EMOTIONS = ["confident", "angry", "laughing", "thinking", "shocked", "cheering"] as const;
export type Emotion = (typeof EMOTIONS)[number];

export const ACTIONS = [
  "auto",
  "idle",
  "talking",
  "walking",
  "pointing",
  "holdingBlueprint",
  "facepalm",
  "cheering",
  "thinking",
  "laughing",
  "shrug",
] as const;
export type Action = (typeof ACTIONS)[number];

export const ACCESSORIES = ["none", "hardhat", "tie", "clipboard"] as const;
export type Accessory = (typeof ACCESSORIES)[number];

export const DIAGRAMS = [
  "none",
  "titleCard",
  "pipeCompare",
  "loopedPipe",
  "forceArrows",
  "stressMeter",
  "blueprint",
  "splitScreen",
  "burst",
  "thermometer",
  "counter",
  "cracks",
  "swayTower",
  "wheelCone",
  "checklist",
] as const;
export type DiagramType = (typeof DIAGRAMS)[number];

export const CAMERA_MOVES = ["static", "slowZoomIn", "slowZoomOut", "panLeft", "panRight", "panUp", "shake", "punchIn"] as const;
export type CameraMove = (typeof CAMERA_MOVES)[number];

export const TRANSITIONS = ["whipPan", "paperSlide", "zoomPunch", "cut"] as const;
export type TransitionType = (typeof TRANSITIONS)[number];

export const THEMES = ["whiteboard", "kraft", "blueprint"] as const;
export type ThemeName = (typeof THEMES)[number];

export type VideoFormat = "vertical" | "landscape";

export type BeatNumber = 1 | 2 | 3 | 4 | 5;

export interface Character {
  id: string;
  name: string;
  /** Horizontal position, 0 (left edge) .. 1 (right edge). */
  x: number;
  emotion: Emotion;
  action: Action;
  accessory: Accessory;
  /** Line colour accent for the character (hat / tie / name tag). */
  color: string;
  facing: "left" | "right";
  /** True for the character whose mouth moves with the narration. */
  speaking: boolean;
}

export interface Scene {
  id: string;
  beat: BeatNumber;
  narration: string;
  durationSec: number;
  /** Short punchy on-screen heading (e.g. "1,000 LOOPS?!"). Optional. */
  headline?: string;
  characters: Character[];
  diagram: DiagramType;
  /** Up to two labels used by the diagram (e.g. ["STRAIGHT", "LOOPED"]). */
  diagramLabels: [string, string];
  /** 0..1 how violent the physics overlay is (climax scenes use ~1). */
  intensity: number;
  camera: CameraMove;
  /** Base zoom for the scene. 1 = full frame. */
  zoom: number;
  transition: TransitionType;
  /** Optional voiceover clip for this scene (served by /api/media/...). */
  audioUrl?: string;
  /** Optional AI-generated background (served by /api/media/...). */
  backgroundUrl?: string;
}

export interface ShortsMetadata {
  title: string;
  description: string;
  hashtags: string[];
}

export interface StyleProfile {
  source: string;
  wordsPerMinute: number;
  avgSentenceWords: number;
  hookText: string;
  questionRate: number;
  totalSeconds: number;
  notes: string[];
  /** Visual cues spotted in the reference (numbers, comparisons, reveals…). */
  visualCues?: string[];
  /** Typical opening move of the hook, e.g. "question", "number", "you-statement". */
  hookStyle?: string;
}

export interface AudioMix {
  /** Procedural sound effects (whoosh, pop, tick, boom, snap). */
  sfx: boolean;
  /** 0..1 */
  sfxVolume: number;
  /** Procedural background music bed. */
  music: boolean;
  /** 0..1 */
  musicVolume: number;
}

export const DEFAULT_AUDIO: AudioMix = { sfx: true, sfxVolume: 0.7, music: true, musicVolume: 0.35 };

export interface Project {
  id: string;
  title: string;
  topic: string;
  format: VideoFormat;
  theme: ThemeName;
  fps: number;
  scenes: Scene[];
  metadata: ShortsMetadata;
  /** Show captions (word-by-word). */
  captions: boolean;
  audio: AudioMix;
  styleProfile?: StyleProfile;
}

export interface CompositionProps {
  project: Project;
  [key: string]: unknown;
}

export const BEAT_INFO: Record<BeatNumber, { name: string; range: string; hint: string }> = {
  1: { name: "The Hook & Stakes", range: "0:00–0:15", hint: "Visual oddity + high-stakes challenge" },
  2: { name: 'The "Obvious" Shortcut', range: "0:15–0:35", hint: "What the rival / conventional wisdom does" },
  3: { name: "The Weird Solution & Mockery", range: "0:35–1:05", hint: "Counterintuitive design + characters doubting" },
  4: { name: "The Science / Physics Climax", range: "1:05–1:40", hint: "Real-world stress hits; the obvious approach fails" },
  5: { name: "The Payoff", range: "1:40–2:00", hint: "Why the weird design survives + vindication" },
};
