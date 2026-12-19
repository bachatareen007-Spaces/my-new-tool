import type { Accessory, Action, BeatNumber, CameraMove, Character, DiagramType, Emotion, Scene, TransitionType } from "./types";
import { estimateSeconds } from "./timing";

let counter = 0;
export function uid(prefix = "id") {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export const HERO_COLOR = "#f97316";
export const RIVAL_COLOR = "#64748b";

export function makeCharacter(
  role: "hero" | "rival" | "extra",
  opts: Partial<Character> & { emotion?: Emotion; action?: Action } = {},
): Character {
  const base: Record<typeof role, { name: string; x: number; accessory: Accessory; color: string; facing: "left" | "right" }> = {
    hero: { name: "Engineer", x: 0.3, accessory: "hardhat", color: HERO_COLOR, facing: "right" },
    rival: { name: "Rival", x: 0.72, accessory: "tie", color: RIVAL_COLOR, facing: "left" },
    extra: { name: "Crowd", x: 0.88, accessory: "none", color: "#a855f7", facing: "left" },
  };
  const b = base[role];
  return {
    id: uid("ch"),
    name: b.name,
    x: b.x,
    emotion: "confident",
    action: "auto",
    accessory: b.accessory,
    color: b.color,
    facing: b.facing,
    speaking: role === "hero",
    ...opts,
  };
}

export interface SceneSpec {
  beat: BeatNumber;
  narration: string;
  headline?: string;
  diagram?: DiagramType;
  labels?: [string, string];
  intensity?: number;
  camera?: CameraMove;
  zoom?: number;
  transition?: TransitionType;
  characters?: Character[];
  durationSec?: number;
}

export function makeScene(spec: SceneSpec, wpm = 175): Scene {
  return {
    id: uid("sc"),
    beat: spec.beat,
    narration: spec.narration,
    durationSec: spec.durationSec ?? estimateSeconds(spec.narration, wpm),
    headline: spec.headline,
    characters: spec.characters ?? [],
    diagram: spec.diagram ?? "none",
    diagramLabels: spec.labels ?? ["", ""],
    intensity: spec.intensity ?? 0.5,
    camera: spec.camera ?? "slowZoomIn",
    zoom: spec.zoom ?? 1,
    transition: spec.transition ?? "whipPan",
  };
}
