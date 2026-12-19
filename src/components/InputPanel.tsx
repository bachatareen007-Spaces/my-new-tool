"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Loader2, Link2, ScanText, Wand2, SquarePlay } from "lucide-react";
import type { Project, StyleProfile, ThemeName, VideoFormat } from "@/lib/types";
import { THEME_MAP } from "@/lib/themes";
import { STYLE_PRESETS, type StylePreset } from "@/lib/presets";
import type { StyleBlueprint } from "@/lib/style";
import { clientKeys, type Settings } from "@/lib/client/settings";

const EXAMPLES = [
  "Why train wheels are cone-shaped instead of flat",
  "Why skyscrapers have giant hanging balls inside",
  "Why he bent a pipeline into 1,000 loops instead of laying it straight",
  "Why old stone bridges are arches instead of flat beams",
];

interface Props {
  project: Project;
  style?: StyleProfile;
  settings: Settings;
  onStyle: (s: StyleProfile | undefined) => void;
  onFormat: (f: VideoFormat) => void;
  onTheme: (t: ThemeName) => void;
  onGenerated: (p: Project, message?: string) => void;
  onError: (m: string) => void;
}

interface Analysis {
  blueprint: StyleBlueprint;
  method: string;
  segmentCount: number;
}

export function InputPanel({ project, style, settings, onStyle, onFormat, onTheme, onGenerated, onError }: Props) {
  const [url, setUrl] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState("");
  const [presetId, setPresetId] = useState<string | null>(style ? null : STYLE_PRESETS[0].id);
  const [topic, setTopic] = useState(project.topic);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState<"analyze" | "paste" | "generate" | null>(null);
  const [zeroApi, setZeroApi] = useState(false);

  async function analyze(kind: "analyze" | "paste") {
    const payload = kind === "analyze" ? { url } : { text: pasted };
    setBusy(kind);
    try {
      const res = await fetch("/api/transcript", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setAnalysis(data);
      setPresetId(null);
      onStyle(data.blueprint);
    } catch (e) {
      if (kind === "analyze") {
        setPasteOpen(true);
        onError(`${(e as Error).message}. Paste the video's transcript or description below instead.`);
      } else onError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function choosePreset(p: StylePreset) {
    setPresetId(p.id);
    setAnalysis(null);
    onStyle(p.profile);
  }

  async function generate() {
    setBusy("generate");
    try {
      const activeStyle = style ?? STYLE_PRESETS.find((p) => p.id === presetId)?.profile ?? STYLE_PRESETS[0].profile;
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, format: project.format, theme: project.theme, style: activeStyle, keys: clientKeys(settings), mode: zeroApi ? "fallback" : "auto" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      const label = data.provider === "fallback" ? "Zero-API template" : data.provider === "anthropic" ? "Claude" : "OpenAI";
      onGenerated(data.project, data.warning ?? `Storyboard ready (${data.project.scenes.length} scenes, written by ${label}).`);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel flex flex-col gap-5 p-4">
      <StepTitle n={1} title="Reference & Topic" />

      <div>
        <label className="label">Reference YouTube URL (optional)</label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <SquarePlay size={16} className="pointer-events-none absolute left-2.5 top-2.5 text-zinc-500" />
            <input className="field pl-8" placeholder="https://youtube.com/shorts/…" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
          <button className="btn-ghost" onClick={() => analyze("analyze")} disabled={!url.trim() || busy !== null} title="Fetch transcript and analyse pacing">
            {busy === "analyze" ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
            Analyse
          </button>
        </div>

        <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03]">
          <button className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-semibold text-zinc-300 hover:text-white" onClick={() => setPasteOpen((o) => !o)} aria-expanded={pasteOpen}>
            {pasteOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            Or paste reference transcript / video description
          </button>
          {pasteOpen ? (
            <div className="flex flex-col gap-2 px-3 pb-3">
              <textarea
                className="field min-h-[110px] resize-y font-mono text-[12px] leading-snug"
                placeholder={"Paste YouTube's “Show transcript” text, a .vtt/.srt file, chapter timestamps, or just the description.\n0:00 This engineer bent a pipeline into 1,000 loops…"}
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
              />
              <button className="btn-ghost text-xs" onClick={() => analyze("paste")} disabled={pasted.trim().length < 20 || busy !== null}>
                {busy === "paste" ? <Loader2 size={14} className="animate-spin" /> : <ScanText size={14} />} Extract style blueprint
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-3">
          <label className="label">…or a one-click style preset</label>
          <div className="flex flex-col gap-1.5">
            {STYLE_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => choosePreset(p)}
                className={`rounded-lg border px-3 py-2 text-left transition ${presetId === p.id ? "border-amber-400 bg-amber-400/10" : "border-white/10 bg-white/5 hover:bg-white/10"}`}
              >
                <div className="text-sm font-semibold text-zinc-100">{p.label}</div>
                <div className="text-[11px] text-zinc-400">{p.blurb}</div>
                {presetId === p.id && !topic.trim() ? (
                  <span
                    role="link"
                    tabIndex={0}
                    className="mt-1 inline-block text-[11px] text-amber-300 underline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTopic(p.example);
                    }}
                  >
                    Use example topic
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        {style ? <BlueprintCard style={style} analysis={analysis} /> : null}
      </div>

      <div>
        <label className="label">Topic &amp; reasoning</label>
        <textarea
          className="field min-h-[140px] resize-y leading-relaxed"
          placeholder="Your idea, engineering principle or story premise. Add a few sentences of reasoning for a richer script."
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLES.map((ex) => (
            <button key={ex} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/10" onClick={() => setTopic(ex)}>
              {ex}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label">Format &amp; length</label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["vertical", "9:16 Vertical Short", "60s–120s"],
              ["landscape", "16:9 Landscape", "2–5 min"],
            ] as const
          ).map(([f, name, len]) => (
            <button
              key={f}
              onClick={() => onFormat(f)}
              className={`rounded-xl border p-3 text-left transition ${project.format === f ? "border-amber-400 bg-amber-400/10" : "border-white/10 bg-white/5 hover:bg-white/10"}`}
            >
              <div className={`mb-2 rounded border-2 ${project.format === f ? "border-amber-400" : "border-zinc-500"} ${f === "vertical" ? "h-10 w-6" : "h-6 w-10"}`} />
              <div className="text-sm font-semibold text-zinc-100">{name}</div>
              <div className="text-[11px] text-zinc-400">{len}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label">Visual theme</label>
        <div className="grid grid-cols-3 gap-2">
          {Object.values(THEME_MAP).map((t) => (
            <button
              key={t.name}
              onClick={() => onTheme(t.name)}
              className={`overflow-hidden rounded-xl border text-left transition ${project.theme === t.name ? "border-amber-400 ring-2 ring-amber-400/30" : "border-white/10 hover:border-white/30"}`}
            >
              <div className="flex h-12 items-end gap-1 p-2" style={{ background: t.bg }}>
                <span className="h-2 w-6 rounded" style={{ background: t.ink }} />
                <span className="h-2 w-3 rounded" style={{ background: t.red }} />
                <span className="h-2 w-3 rounded" style={{ background: t.blue }} />
              </div>
              <div className="px-2 py-1.5 text-[11px] font-semibold text-zinc-200">{t.label}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-xs text-zinc-400">
          <input type="checkbox" checked={zeroApi} onChange={(e) => setZeroApi(e.target.checked)} />
          Force Zero-API template (skip AI even if a key is set)
        </label>
        <button className="btn-primary py-3 text-base" onClick={generate} disabled={busy !== null || topic.trim().length < 5}>
          {busy === "generate" ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />}
          Generate 5-beat storyboard
        </button>
        <p className="text-[11px] text-zinc-500">
          Replaces the current storyboard. With no API key, a template script is built from your topic so you can preview and render right away.
        </p>
      </div>
    </section>
  );
}

function BlueprintCard({ style, analysis }: { style: StyleProfile; analysis: Analysis | null }) {
  const beats = analysis?.blueprint.beats;
  return (
    <div className="mt-3 rounded-lg border border-white/10 bg-black/20 p-3 text-xs text-zinc-300">
      <div className="mb-1 font-semibold text-zinc-100">Style blueprint · {style.source.startsWith("http") ? "YouTube reference" : style.source.replace(/^Preset: /, "")}</div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="WPM" value={style.wordsPerMinute} />
        <Stat label="Words/sent." value={style.avgSentenceWords} />
        <Stat label="Length" value={style.totalSeconds ? `${style.totalSeconds}s` : "–"} />
      </div>
      {style.hookStyle ? (
        <p className="mt-2">
          <span className="text-zinc-500">Hook:</span> {style.hookStyle}
        </p>
      ) : null}
      {style.hookText ? <p className="mt-1 line-clamp-3 italic text-zinc-400">“{style.hookText}”</p> : null}
      {style.visualCues?.length ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {style.visualCues.map((c) => (
            <span key={c} className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] text-sky-200">
              {c}
            </span>
          ))}
        </div>
      ) : null}
      {beats?.length && style.totalSeconds ? (
        <div className="mt-2 flex flex-col gap-1">
          {beats.map((b) => (
            <div key={b.beat} className="flex gap-2 text-[11px]">
              <span className="w-16 shrink-0 tabular-nums text-zinc-500">
                B{b.beat} {b.from}–{b.to}s
              </span>
              <span className="line-clamp-1 text-zinc-400">{b.text || "—"}</span>
            </div>
          ))}
        </div>
      ) : null}
      {style.notes.length ? <p className="mt-2 text-zinc-400">{style.notes.join(" · ")}</p> : null}
      {analysis ? (
        <p className="mt-1 text-[11px] text-zinc-500">
          {analysis.segmentCount} lines via {analysis.method}
        </p>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md bg-white/5 px-2 py-1">
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="font-semibold text-zinc-100">{value}</div>
    </div>
  );
}

export function StepTitle({ n, title, right }: { n: number; title: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-zinc-950">{n}</span>
      <h2 className="font-display text-xl text-white">{title}</h2>
      <div className="ml-auto">{right}</div>
    </div>
  );
}
