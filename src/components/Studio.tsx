"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { Clapperboard, KeyRound, RotateCcw, Sparkles } from "lucide-react";
import type { Project, Scene, StyleProfile, ThemeName, VideoFormat } from "@/lib/types";
import { demoProject } from "@/lib/demo";
import { normalizeProject } from "@/lib/normalize";
import { sceneOffsets } from "@/lib/timing";
import { useLocalStorage, useSettings } from "@/lib/client/settings";
import { InputPanel } from "./InputPanel";
import { Storyboard } from "./Storyboard";
import { PreviewPanel } from "./PreviewPanel";
import { SettingsDrawer } from "./SettingsDrawer";
import { AudioToolbar } from "./AudioToolbar";

const PROJECT_KEY = "sfs.project.v1";

export default function Studio() {
  const { settings, update } = useSettings();
  const [stored, setStored] = useLocalStorage<{ project: Project | null }>(PROJECT_KEY, { project: null });
  const [project, setProjectState] = useState<Project>(() => (stored.project ? normalizeProject(stored.project) : demoProject()));
  const [style, setStyle] = useState<StyleProfile | undefined>(project.styleProfile);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentScene, setCurrentScene] = useState(0);
  const [toast, setToast] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const playerRef = useRef<PlayerRef>(null);

  const setProject = useCallback(
    (next: Project | ((p: Project) => Project)) => {
      setProjectState((prev) => {
        const value = typeof next === "function" ? next(prev) : next;
        setStored({ project: value });
        return value;
      });
    },
    [setStored],
  );

  const notify = useCallback((kind: "info" | "error", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast((t) => (t?.text === text ? null : t)), 6000);
  }, []);

  const updateScene = useCallback(
    (id: string, patch: Partial<Scene>) => setProject((p) => ({ ...p, scenes: p.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
    [setProject],
  );

  const seekToScene = useCallback(
    (index: number) => {
      const { starts } = sceneOffsets(project);
      playerRef.current?.seekTo((starts[index] ?? 0) + 1);
      setCurrentScene(index);
    },
    [project],
  );

  const [envKeys, setEnvKeys] = useState<{ anthropic: boolean; openai: boolean } | null>(null);
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setEnvKeys(d.env))
      .catch(() => setEnvKeys(null));
  }, []);
  const hasLLM = Boolean(settings.anthropicKey || settings.openaiKey || envKeys?.anthropic || envKeys?.openai);
  const mode = hasLLM ? "AI" : "Zero-API";

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-[1800px] items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-zinc-950">
              <Clapperboard size={20} />
            </div>
            <div>
              <div className="font-display text-lg leading-none text-white">Stick-Figure Shorts Studio</div>
              <div className="text-[11px] text-zinc-400">Science &amp; story explainers · Next.js + Remotion</div>
            </div>
          </div>
          <span
            className={`ml-2 rounded-full px-2.5 py-1 text-[11px] font-semibold ${hasLLM ? "bg-emerald-500/15 text-emerald-300" : "bg-sky-500/15 text-sky-300"}`}
            title={hasLLM ? "Scripts are written by your AI key" : "Template scripts + procedural animation, no keys needed."}
          >
            <Sparkles size={12} className="mr-1 inline" />
            {mode} mode
          </span>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <AudioToolbar audio={project.audio} onChange={(patch) => setProject((p) => ({ ...p, audio: { ...p.audio, ...patch } }))} />
            <button
              className="btn-ghost"
              onClick={() => {
                setProject(demoProject());
                setStyle(undefined);
                notify("info", "Loaded the demo project.");
              }}
            >
              <RotateCcw size={16} /> Load demo
            </button>
            <button className="btn-ghost" onClick={() => setSettingsOpen(true)}>
              <KeyRound size={16} /> API keys &amp; voice
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1800px] gap-4 p-4 lg:grid-cols-[340px_minmax(0,1fr)] 2xl:grid-cols-[360px_minmax(0,1fr)_440px]">
        <div className="order-1 lg:col-start-1 lg:row-start-1">
        <InputPanel
          project={project}
          style={style}
          settings={settings}
          onStyle={setStyle}
          onFormat={(format: VideoFormat) => setProject((p) => ({ ...p, format }))}
          onTheme={(theme: ThemeName) => setProject((p) => ({ ...p, theme }))}
          onGenerated={(p, msg) => {
            setProject(p);
            setCurrentScene(0);
            if (msg) notify("info", msg);
          }}
          onError={(m) => notify("error", m)}
        />
        </div>
        <div className="order-3 lg:order-none lg:col-span-2 lg:row-start-2 2xl:col-span-1 2xl:col-start-2 2xl:row-start-1">
          <Storyboard
            project={project}
            setProject={setProject}
            updateScene={updateScene}
            currentScene={currentScene}
            onSeek={seekToScene}
            settings={settings}
            notify={notify}
          />
        </div>
        <div className="order-2 lg:order-none lg:col-start-2 lg:row-start-1 2xl:col-start-3">
          <PreviewPanel
            project={project}
            setProject={setProject}
            playerRef={playerRef}
            settings={settings}
            onSceneChange={setCurrentScene}
            notify={notify}
          />
        </div>
      </main>

      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} settings={settings} update={update} />

      {toast ? (
        <div
          className={`fixed bottom-4 left-1/2 z-50 max-w-xl -translate-x-1/2 rounded-xl px-4 py-3 text-sm shadow-2xl ${
            toast.kind === "error" ? "bg-red-500 text-white" : "bg-zinc-100 text-zinc-900"
          }`}
          role="status"
        >
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}
