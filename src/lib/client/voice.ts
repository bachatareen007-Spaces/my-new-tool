"use client";

import { getAudioDurationInSeconds } from "@remotion/media-utils";
import type { Scene } from "../types";
import { clientKeys, type Settings } from "./settings";

/** Generate a voiceover clip for one scene. Returns the patch to apply. */
export async function voiceScene(scene: Scene, settings: Settings): Promise<Partial<Scene>> {
  const provider = settings.voiceMode === "browser" ? "local" : settings.voiceMode;
  const res = await fetch("/api/voiceover", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: scene.narration,
      provider,
      voice: settings.kokoroVoice,
      speed: settings.speed,
      refAudioUrl: settings.f5RefAudioUrl,
      keys: clientKeys(settings),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Voiceover failed");
  let duration: number | null = data.durationSec ?? null;
  if (!duration) {
    try {
      duration = await getAudioDurationInSeconds(data.url);
    } catch {
      duration = null;
    }
  }
  const patch: Partial<Scene> = { audioUrl: data.url };
  if (settings.fitToAudio && duration) patch.durationSec = Math.round((duration + 0.35) * 10) / 10;
  return patch;
}

/** Speak a line with the browser voice, stretched to roughly fit `seconds`. */
export function speakPreview(text: string, seconds: number, baseRate: number) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const words = text.split(/\s+/).filter(Boolean).length;
  const natural = words / 2.6; // seconds at rate 1
  const rate = Math.min(2, Math.max(0.8, (natural / Math.max(1, seconds - 0.3)) * 1.0, baseRate * 0.9));
  const u = new SpeechSynthesisUtterance(text);
  u.rate = rate;
  const voices = synth.getVoices();
  const en = voices.find((v) => /en[-_]US/i.test(v.lang) && /natural|neural|google|samantha|daniel|alex/i.test(v.name)) ?? voices.find((v) => v.lang.startsWith("en"));
  if (en) u.voice = en;
  synth.speak(u);
}

export function stopPreviewSpeech() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
