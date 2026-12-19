"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { Check, Clipboard, Download, Film, Loader2, Mic, Volume2, VolumeX } from "lucide-react";
import { StickFigureShort } from "@/remotion/StickFigureShort";
import type { CompositionProps, Project } from "@/lib/types";
import { dimensionsFor, formatTime, sceneIndexAtFrame, totalFrames } from "@/lib/timing";
import type { Settings } from "@/lib/client/settings";
import { speakPreview, stopPreviewSpeech, voiceScene } from "@/lib/client/voice";
import { StepTitle } from "./InputPanel";

interface Props {
  project: Project;
  setProject: (p: Project | ((p: Project) => Project)) => void;
  playerRef: RefObject<PlayerRef | null>;
  settings: Settings;
  onSceneChange: (i: number) => void;
  notify: (kind: "info" | "error", text: string) => void;
}

interface Job {
  id: string;
  status: "bundling" | "rendering" | "done" | "error";
  progress: number;
  renderedFrames: number;
  totalFrames: number;
  error?: string;
}

export function PreviewPanel({ project, setProject, playerRef, settings, onSceneChange, notify }: Props) {
  const { width, height } = dimensionsFor(project.format);
  const duration = totalFrames(project);
  const inputProps = useMemo<CompositionProps>(() => ({ project }), [project]);
  const [browserVoice, setBrowserVoice] = useState(true);
  const [voicing, setVoicing] = useState<{ done: number; total: number } | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // Keep the latest values available to player event listeners.
  const live = useRef({ project, browserVoice, settings, onSceneChange, lastScene: -1, playing: false });
  live.current.project = project;
  live.current.browserVoice = browserVoice;
  live.current.settings = settings;
  live.current.onSceneChange = onSceneChange;

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const sayScene = (i: number) => {
      const { project: p, browserVoice: bv, settings: st } = live.current;
      const sc = p.scenes[i];
      if (!sc || !bv || sc.audioUrl || !live.current.playing) return;
      speakPreview(sc.narration, sc.durationSec, st.speed);
    };
    const onFrame = (e: { detail: { frame: number } }) => {
      const i = sceneIndexAtFrame(live.current.project, e.detail.frame);
      if (i !== live.current.lastScene) {
        live.current.lastScene = i;
        live.current.onSceneChange(i);
        sayScene(i);
      }
    };
    const onPlay = () => {
      live.current.playing = true;
      const i = sceneIndexAtFrame(live.current.project, player.getCurrentFrame());
      live.current.lastScene = i;
      sayScene(i);
    };
    const onStop = () => {
      live.current.playing = false;
      stopPreviewSpeech();
    };
    player.addEventListener("frameupdate", onFrame);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onStop);
    player.addEventListener("ended", onStop);
    player.addEventListener("seeked", () => (live.current.lastScene = -1));
    return () => {
      player.removeEventListener("frameupdate", onFrame);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onStop);
      player.removeEventListener("ended", onStop);
      stopPreviewSpeech();
    };
  }, [playerRef, project.format]);

  useEffect(() => {
    if (!job || job.status === "done" || job.status === "error") return;
    const t = window.setInterval(async () => {
      const res = await fetch(`/api/render?id=${job.id}`);
      if (res.ok) setJob(await res.json());
    }, 1000);
    return () => window.clearInterval(t);
  }, [job]);

  useEffect(() => {
    if (job?.status === "error") notify("error", `Render failed: ${job.error}`);
    if (job?.status === "done") notify("info", "Render finished: out/video.mp4");
  }, [job?.status, job?.error, notify]);

  async function voiceAll() {
    const scenes = project.scenes;
    setVoicing({ done: 0, total: scenes.length });
    let failed = 0;
    let lastError = "";
    for (let i = 0; i < scenes.length; i++) {
      try {
        const patch = await voiceScene(scenes[i], settings);
        setProject((p) => ({ ...p, scenes: p.scenes.map((s) => (s.id === scenes[i].id ? { ...s, ...patch } : s)) }));
      } catch (e) {
        failed++;
        lastError = (e as Error).message;
        if (i === 0) break; // same error for every scene, stop early
      }
      setVoicing({ done: i + 1, total: scenes.length });
    }
    setVoicing(null);
    if (failed) notify("error", lastError);
    else notify("info", "Voiceover generated for every scene.");
  }

  async function exportMp4() {
    playerRef.current?.pause();
    const res = await fetch("/api/render", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project }) });
    const data = await res.json();
    if (!res.ok) return notify("error", data.error || "Could not start render");
    setJob(data);
  }

  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1500);
  };

  const rendering = job && (job.status === "bundling" || job.status === "rendering");
  const voicedCount = project.scenes.filter((s) => s.audioUrl).length;
  const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "short";
  const hashtags = project.metadata.hashtags.join(" ");

  return (
    <section className="panel flex flex-col gap-4 p-4 2xl:sticky 2xl:top-[76px]">
      <StepTitle
        n={3}
        title="Preview & Export"
        right={
          <span className="text-xs text-zinc-400">
            {width}×{height} · {formatTime(duration / project.fps)}
          </span>
        }
      />

      <div className="mx-auto w-full overflow-hidden rounded-xl border border-white/10 bg-black" style={{ maxWidth: project.format === "vertical" ? 400 : "100%" }}>
        <Player
          key={project.format}
          ref={playerRef}
          component={StickFigureShort}
          inputProps={inputProps}
          durationInFrames={duration}
          fps={project.fps}
          compositionWidth={width}
          compositionHeight={height}
          style={{ width: "100%", aspectRatio: `${width} / ${height}` }}
          controls
          clickToPlay
          doubleClickToFullscreen
          spaceKeyToPlayOrPause
          acknowledgeRemotionLicense
          initialFrame={Math.min(20, duration - 1)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-ghost text-xs" onClick={() => setBrowserVoice((v) => !v)} title="Read scenes without a voice clip aloud with your browser's voice while previewing">
          {browserVoice ? <Volume2 size={14} /> : <VolumeX size={14} />} Browser voice {browserVoice ? "on" : "off"}
        </button>
        <button className="btn-ghost text-xs" onClick={voiceAll} disabled={voicing !== null}>
          {voicing ? <Loader2 size={14} className="animate-spin" /> : <Mic size={14} />}
          {voicing ? `Voicing ${voicing.done}/${voicing.total}` : `Generate voiceover (${settings.voiceMode === "browser" ? "local" : settings.voiceMode})`}
        </button>
        {voicedCount ? (
          <button className="btn-ghost text-xs" onClick={() => setProject((p) => ({ ...p, scenes: p.scenes.map((s) => ({ ...s, audioUrl: undefined })) }))}>
            Clear voice ({voicedCount})
          </button>
        ) : null}
      </div>
      <p className="-mt-2 text-[11px] leading-snug text-zinc-500">
        Browser voice is preview only. For sound in the MP4, generate a voiceover (local OS voice works without keys; Kokoro needs FAL_KEY). {voicedCount}/{project.scenes.length} scenes voiced.
      </p>

      <div className="rounded-xl border border-white/10 bg-black/20 p-3">
        <button className="btn-primary w-full py-3" onClick={exportMp4} disabled={Boolean(rendering) || !project.scenes.length}>
          {rendering ? <Loader2 size={18} className="animate-spin" /> : <Film size={18} />}
          {rendering ? (job!.status === "bundling" ? "Bundling…" : `Rendering ${Math.round(job!.progress * 100)}%`) : `Export MP4 (${width}×${height} @ ${project.fps}fps)`}
        </button>
        {rendering ? (
          <div className="mt-2">
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-amber-400 transition-all" style={{ width: `${Math.round(job!.progress * 100)}%` }} />
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">
              {job!.renderedFrames}/{job!.totalFrames || "…"} frames. The first export also downloads a headless Chrome, so it can take a minute.
            </div>
          </div>
        ) : null}
        {job?.status === "done" ? (
          <a className="btn-ghost mt-2 w-full border-emerald-400/40 text-emerald-300" href={`/api/download?name=${slug}&t=${job.id}`}>
            <Download size={16} /> Download video.mp4
          </a>
        ) : null}
        {job?.status === "error" ? <p className="mt-2 break-words text-xs text-red-300">{job.error}</p> : null}
      </div>

      <div className="flex flex-col gap-2">
        <div className="label mb-0">YouTube Shorts metadata</div>
        <MetaField label="Title" value={project.metadata.title} onChange={(v) => setProject((p) => ({ ...p, metadata: { ...p.metadata, title: v } }))} onCopy={() => copy("title", project.metadata.title)} copied={copied === "title"} />
        <MetaField
          label="Description"
          multiline
          value={project.metadata.description}
          onChange={(v) => setProject((p) => ({ ...p, metadata: { ...p.metadata, description: v } }))}
          onCopy={() => copy("desc", `${project.metadata.description}\n\n${hashtags}`)}
          copied={copied === "desc"}
        />
        <MetaField
          label="Hashtags"
          value={hashtags}
          onChange={(v) => setProject((p) => ({ ...p, metadata: { ...p.metadata, hashtags: v.split(/[\s,]+/).filter(Boolean).map((h) => (h.startsWith("#") ? h : `#${h}`)) } }))}
          onCopy={() => copy("tags", hashtags)}
          copied={copied === "tags"}
        />
      </div>
    </section>
  );
}

function MetaField({ label, value, onChange, onCopy, copied, multiline }: { label: string; value: string; onChange: (v: string) => void; onCopy: () => void; copied: boolean; multiline?: boolean }) {
  return (
    <div>
      <div className="mb-0.5 flex items-center">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{label}</span>
        <button className="ml-auto flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100" onClick={onCopy}>
          {copied ? <Check size={12} /> : <Clipboard size={12} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {multiline ? (
        <textarea className="field min-h-[90px] text-xs" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="field text-xs" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
