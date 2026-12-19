import type { ThemeName } from "./types";

export interface Theme {
  name: ThemeName;
  label: string;
  bg: string;
  bg2: string;
  ink: string;
  soft: string;
  grid: string;
  red: string;
  blue: string;
  green: string;
  yellow: string;
  captionBg: string;
  captionText: string;
  highlight: string;
  highlightText: string;
}

export const THEME_MAP: Record<ThemeName, Theme> = {
  whiteboard: {
    name: "whiteboard",
    label: "Clean Whiteboard",
    bg: "#fbfaf6",
    bg2: "#efede6",
    ink: "#18181b",
    soft: "#9ca3af",
    grid: "rgba(24,24,27,0.06)",
    red: "#e63946",
    blue: "#1d70b8",
    green: "#16a34a",
    yellow: "#f6b100",
    captionBg: "rgba(255,255,255,0)",
    captionText: "#ffffff",
    highlight: "#ffd60a",
    highlightText: "#111111",
  },
  kraft: {
    name: "kraft",
    label: "Warm Kraft Paper",
    bg: "#d8b98c",
    bg2: "#c9a674",
    ink: "#2a1a0b",
    soft: "#7c5b36",
    grid: "rgba(42,26,11,0.07)",
    red: "#c2261b",
    blue: "#1f4e8c",
    green: "#2f7d32",
    yellow: "#f2b632",
    captionBg: "rgba(0,0,0,0)",
    captionText: "#fff8ec",
    highlight: "#c2261b",
    highlightText: "#fff8ec",
  },
  blueprint: {
    name: "blueprint",
    label: "Dark Blueprint",
    bg: "#0d3a6b",
    bg2: "#0a2f58",
    ink: "#eef5ff",
    soft: "#8fb3dc",
    grid: "rgba(238,245,255,0.11)",
    red: "#ff5a5f",
    blue: "#6ec6ff",
    green: "#5ee08a",
    yellow: "#ffd166",
    captionBg: "rgba(0,0,0,0)",
    captionText: "#ffffff",
    highlight: "#ffd166",
    highlightText: "#0a2f58",
  },
};

export function getTheme(name: ThemeName | undefined): Theme {
  return THEME_MAP[name ?? "whiteboard"] ?? THEME_MAP.whiteboard;
}
