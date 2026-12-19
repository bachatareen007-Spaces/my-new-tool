import type { StyleProfile } from "./types";

export interface StylePreset {
  id: string;
  label: string;
  blurb: string;
  example: string;
  profile: StyleProfile;
}

/** One-click style presets, used when no reference is analysed. */
export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "viral-engineering",
    label: "Viral Engineering/Physics Short",
    blurb: "Underdog engineer vs rival, one physics idea, fast 2-min arc",
    example: "Why he bent a pipeline into 1,000 loops instead of laying it straight",
    profile: {
      source: "Preset: Viral Engineering/Physics Short",
      wordsPerMinute: 178,
      avgSentenceWords: 10,
      hookText: "This engineer bent a perfectly good pipeline into a thousand loops. And everyone thought he'd lost his mind.",
      hookStyle: "points at a strange object (\"this is…\")",
      questionRate: 0.12,
      totalSeconds: 110,
      notes: ["very fast narration", "underdog vs rival framing", "hook leads with a number", "one physics idea, shown not told"],
      visualCues: ["side-by-side comparisons", "heat / cold overlays", "force arrows / stress meters", "failure moments (cracks, bursts)", "mockery / reaction shots"],
    },
  },
  {
    id: "historical-underdog",
    label: "Historical Underdog Story",
    blurb: "A past moment, doubters, a risky bet that paid off",
    example: "Why a 1930s engineer built a dam curved like a bowl when everyone said it would collapse",
    profile: {
      source: "Preset: Historical Underdog Story",
      wordsPerMinute: 165,
      avgSentenceWords: 12,
      hookText: "In 1931, a young engineer was handed a job nobody wanted, and the plan he chose looked like a mistake.",
      hookStyle: "starts as a story in the past",
      questionRate: 0.08,
      totalSeconds: 115,
      notes: ["story told in past tense", "builds tension before the reveal", "named characters and a clear rival", "ends on a 'still standing today' payoff"],
      visualCues: ["big numbers / units on screen", "blueprints / design reveals", "mockery / reaction shots", "failure moments (cracks, bursts)"],
    },
  },
  {
    id: "everyday-mystery",
    label: "Everyday How-Things-Work Mystery",
    blurb: "Something you see daily, a hidden reason, punchy 60–75 s",
    example: "Why train wheels are cone-shaped instead of flat",
    profile: {
      source: "Preset: Everyday How-Things-Work Mystery",
      wordsPerMinute: 188,
      avgSentenceWords: 8,
      hookText: "You've seen this a thousand times. But have you ever noticed why it's shaped like that?",
      hookStyle: "talks straight to the viewer",
      questionRate: 0.22,
      totalSeconds: 70,
      notes: ["very fast narration", "frequent rhetorical questions", "short punchy sentences", "tight sub-70s runtime"],
      visualCues: ["direct visual call-outs", "side-by-side comparisons", "motion / sway diagrams", "big numbers / units on screen"],
    },
  },
];
