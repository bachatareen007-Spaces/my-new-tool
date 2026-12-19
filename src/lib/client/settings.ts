"use client";

import { useCallback, useEffect, useState } from "react";

export type VoiceMode = "browser" | "local" | "kokoro" | "f5";

export interface Settings {
  anthropicKey: string;
  openaiKey: string;
  falKey: string;
  voiceMode: VoiceMode;
  kokoroVoice: string;
  speed: number;
  f5RefAudioUrl: string;
  fitToAudio: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  anthropicKey: "",
  openaiKey: "",
  falKey: "",
  voiceMode: "browser",
  kokoroVoice: "am_adam",
  speed: 1.1,
  f5RefAudioUrl: "",
  fitToAudio: true,
};

const KEY = "sfs.settings.v1";

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? ({ ...initial, ...JSON.parse(raw) } as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* quota or private mode */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export function useSettings() {
  const [settings, setSettings] = useLocalStorage<Settings>(KEY, DEFAULT_SETTINGS);
  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), [setSettings]);
  return { settings, update };
}

export function clientKeys(s: Settings) {
  return { anthropicKey: s.anthropicKey || undefined, openaiKey: s.openaiKey || undefined, falKey: s.falKey || undefined };
}

export const KOKORO_VOICES = [
  "am_adam",
  "am_michael",
  "am_eric",
  "am_liam",
  "am_onyx",
  "am_puck",
  "am_echo",
  "am_fenrir",
  "af_heart",
  "af_bella",
  "af_nicole",
  "af_sarah",
  "af_sky",
  "af_nova",
  "af_jessica",
  "af_river",
];
