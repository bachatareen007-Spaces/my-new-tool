// Zero-API script generator: turns a topic / reasoning text into a full
// 5-beat stick-figure storyboard with template narration. No keys needed.
import { DEFAULT_AUDIO, type BeatNumber, type DiagramType, type Project, type ShortsMetadata, type StyleProfile, type ThemeName, type VideoFormat } from "./types";
import { makeCharacter as c, makeScene as s, uid } from "./factory";

interface Parsed {
  subject: string;
  verb: string;
  weird: string;
  obvious: string;
  extra: string[];
}

const clean = (t: string) => t.replace(/\s+/g, " ").replace(/[?.!]+$/, "").trim();

export function parseTopic(topic: string): Parsed {
  const sentences = topic
    .split(/(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const first = clean(sentences[0] ?? topic);
  const extra = sentences.slice(1).map(clean).filter((x) => x.length > 8);

  const m = first.match(/^(?:why|how come)\s+(?:do|does|did|are|is)?\s*(.+?)\s+(are|is|have|has|use|uses|got|get|were|was|bent|bend|built|build|put|make|made)\s+(.+?)(?:\s+instead of\s+(.+?))?(?:(?:\s+[-–—]\s+|[,:;]\s*)(.*))?$/i);
  if (m) {
    const [, subject, verb, weird, obvious, rest] = m;
    if (rest) extra.unshift(clean(rest));
    return { subject: clean(subject), verb: verb.toLowerCase(), weird: clean(weird), obvious: obvious ? clean(obvious) : "", extra };
  }
  const io = first.match(/^(.+?)\s+instead of\s+(.+)$/i);
  if (io) return { subject: clean(io[1]), verb: "", weird: clean(io[1]), obvious: clean(io[2]), extra };
  return { subject: first.replace(/^why\s+/i, ""), verb: "", weird: first.replace(/^why\s+/i, ""), obvious: "", extra };
}

interface Kit {
  climax: DiagramType;
  second: DiagramType;
  payoff: DiagramType;
  labels: Record<string, [string, string]>;
  stress: string;
}

/** Pick diagrams that match the physics in the topic. */
function pickKit(topic: string): Kit {
  const t = topic.toLowerCase();
  if (/\b(heat|hot|cold|temperatures?|expan\w*|thermal|freez\w*|ice|icy|pipes?|pipelines?|rail tracks?|bridge joints?)\b/.test(t))
    return {
      climax: "thermometer",
      second: "pipeCompare",
      payoff: "loopedPipe",
      stress: "temperature swings",
      labels: { thermometer: ["HOT", "COLD"], pipeCompare: ["OBVIOUS", "WEIRD"], loopedPipe: ["FLEX ✓", ""] },
    };
  if (/(wind|sway|skyscraper|tower|earthquake|building|damper|ball)/.test(t))
    return {
      climax: "swayTower",
      second: "stressMeter",
      payoff: "swayTower",
      stress: "wind and earthquakes",
      labels: { swayTower: ["WIND", "DAMPER"], stressMeter: ["SWAY", "DANGER"] },
    };
  if (/\b(wheels?|trains?|railways?|cone|curves?)\b/.test(t))
    return {
      climax: "wheelCone",
      second: "forceArrows",
      payoff: "wheelCone",
      stress: "sharp curves",
      labels: { wheelCone: ["SELF-CENTERING", ""], forceArrows: ["SIDE FORCE", ""] },
    };
  if (/\b(weight|load|force|pressure|crush|dams?|walls?|arch(es)?|beams?|bridges?|concrete|strength)\b/.test(t))
    return {
      climax: "forceArrows",
      second: "cracks",
      payoff: "checklist",
      stress: "crushing loads",
      labels: { forceArrows: ["LOAD", ""], cracks: ["CRACKS", ""] },
    };
  return {
    climax: "stressMeter",
    second: "cracks",
    payoff: "checklist",
    stress: "real-world stress",
    labels: { stressMeter: ["STRESS", "FAIL!"], cracks: ["BREAKING", ""] },
  };
}

function madeLine(p: Parsed, subject: string, weird: string) {
  if (p.verb === "have" || p.verb === "has") return `They gave ${subject} ${weird}`;
  if (["are", "is", "were", "was", ""].includes(p.verb)) return `They made ${subject} ${weird}`;
  return `They built ${subject} that ${p.verb} ${weird}`;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const short = (t: string, n = 3) => t.split(" ").slice(0, n).join(" ").toUpperCase();

export interface FallbackOptions {
  topic: string;
  format: VideoFormat;
  theme: ThemeName;
  style?: StyleProfile;
}

export function fallbackProject({ topic, format, theme, style }: FallbackOptions): Project {
  const p = parseTopic(topic);
  const kit = pickKit(topic);
  const wpm = style?.wordsPerMinute ? Math.min(220, Math.max(140, style.wordsPerMinute)) : 175;
  const subject = p.subject || "this design";
  const weird = p.weird || "built the weird way";
  const obvious = p.obvious || "the obvious way";
  const vb = p.verb ? `${p.verb} ` : "";
  const isLong = format === "landscape";

  const hero = (o: Parameters<typeof c>[1] = {}) => c("hero", { name: "Engineer", ...o });
  const rival = (o: Parameters<typeof c>[1] = {}) => c("rival", { name: "Rival", ...o });
  const lbl = (d: DiagramType): [string, string] => kit.labels[d] ?? ["", ""];
  const L = (beat: BeatNumber, narration: string, rest: Omit<Parameters<typeof s>[0], "beat" | "narration"> = {}) => s({ beat, narration, ...rest }, wpm);

  const extras = p.extra.slice(0, isLong ? 6 : 3);

  const scenes = [
    // Beat 1
    L(1, `Why would anyone make ${subject} that ${vb}${weird}? It looks like a mistake. But it is the reason they survive.`, {
      headline: `${short(weird, 3)}?!`,
      diagram: "titleCard",
      camera: "punchIn",
      transition: "zoomPunch",
      labels: [short(weird, 2), "WHY?"],
      characters: [hero({ emotion: "confident", action: "pointing", x: 0.22 })],
    }),
    L(1, `Get it wrong, and the whole thing fails in the real world. Get it right, and it quietly works for decades.`, {
      diagram: "stressMeter",
      labels: ["STAKES", "FAIL"],
      intensity: 0.6,
      camera: "slowZoomIn",
      characters: [hero({ emotion: "shocked", x: 0.5 })],
    }),
    // Beat 2
    L(2, `The obvious answer? ${p.obvious ? `Just make them ${obvious}.` : "Just do it the normal way."} It's simpler, it's cheaper, and everybody already knows how.`, {
      headline: "THE OBVIOUS WAY",
      diagram: "blueprint",
      labels: [short(obvious, 3) || "SIMPLE", "$ CHEAP"],
      transition: "paperSlide",
      camera: "panRight",
      characters: [rival({ emotion: "confident", action: "pointing", x: 0.75, speaking: true })],
    }),
    L(2, `On paper it looks perfect. Fewer parts, less material, and a design anyone can approve in a single meeting.`, {
      diagram: "splitScreen",
      labels: [short(obvious, 2) || "OBVIOUS", short(weird, 2) || "WEIRD"],
      intensity: 0.2,
      camera: "slowZoomOut",
      characters: [rival({ emotion: "cheering", action: "talking", accessory: "clipboard", x: 0.5, speaking: true })],
    }),
    // Beat 3
    L(3, `But the engineers went the other way. ${madeLine(p, subject, weird)}, on purpose.`, {
      headline: "THE WEIRD WAY",
      diagram: kit.payoff === "checklist" ? "blueprint" : kit.payoff,
      labels: kit.payoff === "checklist" ? [short(weird, 3), ""] : lbl(kit.payoff),
      intensity: 0.2,
      transition: "paperSlide",
      camera: "panLeft",
      characters: [hero({ emotion: "confident", action: "holdingBlueprint", x: 0.5 })],
    }),
    L(3, `Everyone laughed. Why build something that strange when the simple version works just fine?`, {
      headline: "HA HA HA",
      camera: "shake",
      characters: [
        hero({ emotion: "angry", action: "facepalm", x: 0.24, speaking: false }),
        rival({ emotion: "laughing", action: "laughing", x: 0.6, speaking: true }),
        c("extra", { name: "Crowd", emotion: "laughing", action: "laughing", x: 0.86, accessory: "tie", color: "#0ea5e9" }),
      ],
    }),
    ...extras.map((line, i) =>
      L(3, `${cap(line)}.`, {
        diagram: i % 2 === 0 ? kit.second : "splitScreen",
        labels: i % 2 === 0 ? lbl(kit.second) : [short(obvious, 2) || "OBVIOUS", short(weird, 2) || "WEIRD"],
        intensity: 0.35,
        camera: i % 2 === 0 ? "slowZoomIn" : "panRight",
        transition: i % 2 === 0 ? "whipPan" : "cut",
        characters: [hero({ emotion: "thinking", action: "thinking", x: 0.5 })],
      }),
    ),
    L(3, `Because they weren't designing for a calm, perfect day. They were designing for the worst day.`, {
      diagram: kit.second,
      labels: lbl(kit.second),
      intensity: 0.15,
      camera: "slowZoomIn",
      transition: "cut",
      characters: [hero({ emotion: "thinking", action: "thinking", x: 0.5 })],
    }),
    // Beat 4
    L(4, `Then the real world hits. ${cap(kit.stress)} push on every joint, again and again, thousands of times.`, {
      headline: "REAL WORLD STRESS",
      diagram: kit.climax,
      labels: lbl(kit.climax),
      intensity: 0.8,
      camera: "panUp",
      transition: "zoomPunch",
      characters: [hero({ emotion: "shocked", action: "pointing", x: 0.2 })],
    }),
    L(4, `The ${p.obvious ? obvious : "simple"} version has nowhere to put that energy. So it fights itself, and the stress keeps climbing.`, {
      diagram: kit.second,
      labels: lbl(kit.second),
      intensity: 0.9,
      camera: "shake",
      characters: [rival({ emotion: "shocked", x: 0.5, speaking: false })],
    }),
    L(4, `Until something gives. Cracks. Failure. Disaster.`, {
      headline: "CRACK!",
      diagram: "burst",
      labels: ["FAIL!", ""],
      intensity: 1,
      camera: "shake",
      transition: "zoomPunch",
      characters: [rival({ emotion: "shocked", action: "facepalm", x: 0.72, speaking: false })],
    }),
    // Beat 5
    L(5, `Meanwhile, the weird design just absorbs it. That strange choice turns a destructive force into harmless motion.`, {
      headline: "IT SURVIVES",
      diagram: kit.payoff,
      labels: kit.payoff === "checklist" ? ["Absorbs stress", "No cracks"] : lbl(kit.payoff),
      intensity: 0.6,
      camera: "slowZoomOut",
      transition: "paperSlide",
      characters: [hero({ emotion: "confident", action: "talking", x: 0.5 })],
    }),
    L(5, `That's why ${subject} ${vb}${weird}. Sometimes the strange-looking answer is the smartest one.`, {
      headline: "WEIRD = GENIUS",
      diagram: "checklist",
      labels: ["Looks weird", "Works better"],
      camera: "punchIn",
      characters: [hero({ emotion: "cheering", action: "cheering", x: 0.3 }), rival({ emotion: "angry", action: "facepalm", x: 0.74, speaking: false })],
    }),
    L(5, `Follow for more engineering that looks crazy, until it isn't.`, {
      headline: "FOLLOW FOR MORE",
      diagram: "titleCard",
      labels: ["CRAZY?", "GENIUS."],
      transition: "zoomPunch",
      characters: [hero({ emotion: "cheering", action: "cheering", x: 0.5 })],
    }),
  ];

  const title = titleCase(`Why ${subject} ${vb}${weird}${p.obvious ? ` instead of ${p.obvious}` : ""}`);
  return {
    id: uid("proj"),
    title,
    topic,
    format,
    theme,
    fps: 30,
    captions: true,
    audio: { ...DEFAULT_AUDIO },
    scenes,
    metadata: buildMetadata(title, topic, subject, obvious),
    styleProfile: style,
  };
}

export function buildMetadata(title: string, topic: string, subject: string, obvious: string): ShortsMetadata {
  const words = `${subject} ${topic}`
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOP.has(w));
  const uniq = Array.from(new Set(words)).slice(0, 4);
  return {
    title: `${title} 🤯 #shorts`.slice(0, 100),
    description: `Everyone thought it was a mistake. ${cap(subject)} could have been ${obvious || "built the obvious way"}, but the weird design is the one that survives the real world. Here is the science behind it, explained with stick figures.\n\n${topic}`,
    hashtags: ["#shorts", "#engineering", "#science", "#physics", "#explained", ...uniq.map((w) => `#${w}`)].slice(0, 10),
  };
}

const SMALL = new Set(["a", "an", "the", "of", "and", "or", "in", "on", "to", "for", "at", "by"]);
function titleCase(t: string) {
  return t
    .split(" ")
    .map((w, i) => (i > 0 && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.replace(/(^|-)(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase())))
    .join(" ");
}

const STOP = new Set(["that", "this", "with", "instead", "have", "they", "their", "there", "them", "what", "when", "which", "would", "could", "inside", "shaped", "from", "into", "giant", "about", "because"]);
