"use client";

import { useState } from "react";
import { Loader2, Link2, Wand2, SquarePlay } from "lucide-react";
import type { Project, StyleProfile, ThemeName, VideoFormat } from "@/lib/types";
import { THEME_MAP } from "@/lib/themes";
import { STYLE_PRESETS } from "@/lib/presets";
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
  profile: StyleProfile;
  beats: { beat: number; from: number; to: number; text: string }[];
  method: string;
  segmentCount: number;
}

export function InputPanel({ project, style, settings, onStyle, onFormat, onTheme, onGenerated, onError }: Props) {
  const [url, setUrl] = useState("");
  const [presetId, setPresetId] = useState(STYLE_PRESETS[0].id);
  const [topic, setTopic] = useState(project.topic);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState<"analyze" | "generate" | null>(null);
  const [zeroApi, setZeroApi] = useState(false);

  async function analyze() {
    if (!url.trim()) return;
    setBusy("analyze");
    try {
      const res = await fetch("/api/transcript", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Transcript failed");
      setAnalysis(data);
      onStyle(data.profile);
    } catch (e) {
      onError(`${(e as Error).message}. Falling back to the selected style preset.`);
      onStyle(STYLE_PRESETS.find((p) => p.id === presetId)?.profile);
    } finally {
      setBusy(null);
    }
  }

  async function generate() {
    setBusy("generate");
    try {
      const activeStyle = style ?? STYLE_PRESETS.find((p) => p.id === presetId)?.profile;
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
          <button className="btn-ghost" onClick={analyze} disabled={!url.trim() || busy !== null} title="Fetch transcript and analyse pacing">
            {busy === "analyze" ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
            Analyse
          </button>
        </div>
        <div className="mt-2">
          <label className="label">…or a style preset</label>
          <select
            className="field"
            value={presetId}
            onChange={(e) => {
              setPresetId(e.target.value);
              setAnalysis(null);
              onStyle(STYLE_PRESETS.find((p) => p.id === e.target.value)?.profile);
            }}
          >
            {STYLE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        {style ? (
          <div className="mt-2 rounded-lg border border-white/10 bg-black/20 p-3 text-xs text-zinc-300">
            <div className="mb-1 font-semibold text-zinc-100">{style.source.startsWith("http") ? "Reference analysis" : style.source}</div>
            <div className="grid grid-cols-3 gap-2">
              <Stat label="WPM" value={style.wordsPerMinute} />
              <Stat label="Words/sent." value={style.avgSentenceWords} />
              <Stat label="Length" value={`${style.totalSeconds}s`} />
            </div>
            {style.hookText ? <p className="mt-2 line-clamp-3 italic text-zinc-400">“{style.hookText}”</p> : null}
            {style.notes.length ? <p className="mt-1 text-zinc-400">{style.notes.join(" · ")}</p> : null}
            {analysis ? (
              <p className="mt-1 text-[11px] text-zinc-500">
                {analysis.segmentCount} caption lines via {analysis.method}
              </p>
            ) : null}
          </div>
        ) : null}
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
