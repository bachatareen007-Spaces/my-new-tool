import type { StyleProfile } from "./types";

/** Built-in style presets, used when no reference URL is analysed. */
export const STYLE_PRESETS: { id: string; label: string; url: string; profile: StyleProfile }[] = [
  {
    id: "viral-engineering",
    label: "Viral engineering story (fast, 2 min)",
    url: "",
    profile: {
      source: "Preset: viral engineering story",
      wordsPerMinute: 178,
      avgSentenceWords: 10,
      hookText: "This engineer bent a perfectly good pipeline into a thousand loops. And everyone thought he'd lost his mind.",
      questionRate: 0.12,
      totalSeconds: 110,
      notes: ["very fast narration", "underdog vs rival framing", "hook leads with a number", "one physics idea, shown not told"],
    },
  },
  {
    id: "quick-science",
    label: "Quick science fact (punchy, 60 s)",
    url: "",
    profile: {
      source: "Preset: quick science fact",
      wordsPerMinute: 190,
      avgSentenceWords: 8,
      hookText: "You've seen this a thousand times. But you've never noticed why it's shaped like that.",
      questionRate: 0.2,
      totalSeconds: 60,
      notes: ["very fast narration", "hook speaks directly to the viewer", "frequent rhetorical questions", "tight sub-70s runtime"],
    },
  },
  {
    id: "story-documentary",
    label: "Mini documentary (calmer, landscape)",
    url: "",
    profile: {
      source: "Preset: mini documentary",
      wordsPerMinute: 155,
      avgSentenceWords: 14,
      hookText: "In 1968, a team of engineers was handed an impossible job, and the solution they chose looked like a mistake.",
      questionRate: 0.08,
      totalSeconds: 240,
      notes: ["measured, slower narration", "historical framing", "builds tension before the reveal"],
    },
  },
];
