import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { ACCESSORIES, ACTIONS, CAMERA_MOVES, DIAGRAMS, EMOTIONS, TRANSITIONS, type Project, type StyleProfile, type ThemeName, type VideoFormat } from "../types";
import { extractJson, normalizeProject } from "../normalize";

export interface GenerateInput {
  topic: string;
  format: VideoFormat;
  theme: ThemeName;
  style?: StyleProfile;
}

const DIAGRAM_GUIDE = `
- titleCard: big title, labels = [main word, stamped word]
- pipeCompare: straight pipe vs looped pipe under hot/cold cycles; intensity >= 0.7 makes the straight one crack. labels = [top name, bottom name]
- loopedPipe: rows of flexing expansion loops. labels = [caption, ""]
- forceArrows: block squeezed by pulsing red arrows. labels = [force name, sub label]
- stressMeter: gauge needle climbing to red; intensity = max level. labels = [meter name, danger word]
- blueprint: blueprint sheet drawing a straight plan + red stamp. labels = [plan name, stamp]
- splitScreen: two panels; intensity < 0.5 means left (obvious) looks good, >= 0.5 means right (weird) wins. labels = [left, right]
- burst: explosion / splash / leak burst. labels = [shout word, ""]
- thermometer: hot vs cold thermometers with heat waves and frost. labels = [hot label, cold label]
- counter: big number counting up. labels = [number like "1,000", unit]
- cracks: wall with spreading stress cracks and falling debris. labels = [title, sub label]
- swayTower: skyscraper swaying in wind; a non-empty 2nd label adds a hanging damper ball. labels = [force, damper name]
- wheelCone: cone-shaped train wheels self-centering on rails. labels = [title, sub label]
- checklist: two items getting green ticks. labels = [item 1, item 2]
- none: characters only (good for reaction / mockery shots)`;

function buildPrompt({ topic, format, style }: GenerateInput) {
  const long = format === "landscape";
  const target = long ? "150–300 seconds (16:9 landscape)" : "60–120 seconds (9:16 vertical Short, aim for ~95 s)";
  const styleText = style
    ? `Match this reference video's pacing: ~${Math.round(style.wordsPerMinute)} words per minute, ~${Math.round(style.avgSentenceWords)} words per sentence, question rate ${(style.questionRate * 100).toFixed(0)}%. Reference hook: "${style.hookText.slice(0, 300)}". Hook style: ${style.hookStyle ?? "n/a"}. Notes: ${style.notes.join("; ")}.${style.visualCues?.length ? ` Visual cues to echo with diagrams: ${style.visualCues.join("; ")}.` : ""}`
    : "Pacing: fast narration (~175 wpm), short punchy sentences of 6–14 words, lots of rhetorical questions in the hook.";

  return `You write viral animated stick-figure explainer Shorts (think "Why He Bent A Pipeline Into 1,000 Loops").
Turn the user's idea into a storyboard for an animated video, length ${target}.

USER IDEA / REASONING:
"""${topic}"""

${styleText}

Use the 5-beat viral explainer arc:
1. The Hook & Stakes (0:00–0:15): visual oddity + high-stakes challenge.
2. The "Obvious" Shortcut (0:15–0:35): what the rival / conventional wisdom does.
3. The Weird Solution & Mockery (0:35–1:05): the underdog's counterintuitive design, characters laughing / doubting.
4. The Science / Physics Climax (1:05–1:40): real-world stress hits; the obvious approach fails dramatically.
5. The Payoff (1:40–2:00): why the weird design survives + satisfying vindication, then a short follow CTA.

Rules:
- ${long ? "18–30" : "12–18"} scenes. Each scene 3–8 seconds of narration (durationSec ≈ words / 2.9). Never more than ~22 words per scene.
- Narration is spoken English for a fast voiceover. No stage directions, no emojis in narration. Keep facts accurate; if unsure, stay qualitative.
- Recurring cast: a hero (accessory "hardhat", color "#f97316", facing "right") and a rival (accessory "tie", color "#64748b", facing "left"). Give them short names. 1–3 characters per scene; exactly one "speaking": true unless it is a pure reaction shot.
- Character x is 0..1 across the frame (hero ~0.25, rival ~0.75, solo ~0.5).
- Vary camera and transition every scene so the viewer never sees a static frame. Climax scenes: intensity 0.8–1, camera "shake" or "punchIn".
- headline: optional 1–4 word ALL CAPS on-screen heading for key moments (about half the scenes).

Allowed values:
emotion: ${EMOTIONS.join(", ")}
action: ${ACTIONS.join(", ")} ("auto" picks one from the emotion)
accessory: ${ACCESSORIES.join(", ")}
camera: ${CAMERA_MOVES.join(", ")}
transition: ${TRANSITIONS.join(", ")}
diagram (choose the one that best visualises the physics of the scene): ${DIAGRAMS.join(", ")}
${DIAGRAM_GUIDE}

Reply with ONLY a JSON object, no prose:
{
  "title": "Why ...",
  "scenes": [
    {
      "beat": 1,
      "narration": "...",
      "durationSec": 5.5,
      "headline": "1,000 LOOPS?!",
      "diagram": "loopedPipe",
      "diagramLabels": ["", ""],
      "intensity": 0.4,
      "camera": "punchIn",
      "zoom": 1,
      "transition": "zoomPunch",
      "characters": [
        { "role": "hero", "name": "Hank", "x": 0.25, "emotion": "confident", "action": "pointing", "accessory": "hardhat", "color": "#f97316", "facing": "right", "speaking": true }
      ]
    }
  ],
  "metadata": {
    "title": "YouTube Shorts title under 70 chars with 1 emoji",
    "description": "2–3 sentence hooky description",
    "hashtags": ["#shorts", "..."]
  }
}`;
}

async function viaAnthropic(key: string, prompt: string) {
  const client = new Anthropic({ apiKey: key });
  const model = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
  const response = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium" },
    messages: [{ role: "user", content: prompt }],
  });
  if (response.stop_reason === "refusal") throw new Error("The model declined this topic. Try rephrasing it.");
  const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return extractJson(text);
}

async function viaOpenAI(key: string, prompt: string) {
  const model = process.env.OPENAI_MODEL || "gpt-5-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You output strict JSON only." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return extractJson(data.choices?.[0]?.message?.content ?? "");
}

export async function generateWithLLM(input: GenerateInput, keys: { anthropic: string; openai: string }): Promise<{ project: Project; provider: string }> {
  const prompt = buildPrompt(input);
  let raw: unknown;
  let provider: string;
  if (keys.anthropic) {
    raw = await viaAnthropic(keys.anthropic, prompt);
    provider = "anthropic";
  } else if (keys.openai) {
    raw = await viaOpenAI(keys.openai, prompt);
    provider = "openai";
  } else {
    throw new Error("No LLM key");
  }
  const project = normalizeProject(raw, { topic: input.topic, format: input.format, theme: input.theme, styleProfile: input.style });
  project.format = input.format;
  project.theme = input.theme;
  project.topic = input.topic;
  if (project.scenes.length < 3) throw new Error("Model returned too few scenes");
  return { project, provider };
}
