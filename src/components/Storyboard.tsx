"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, ImagePlus, Loader2, Mic, Play, Plus, Timer, Trash2, UserPlus, X } from "lucide-react";
import {
  ACCESSORIES,
  ACTIONS,
  BEAT_INFO,
  CAMERA_MOVES,
  DIAGRAMS,
  EMOTIONS,
  TRANSITIONS,
  type BeatNumber,
  type Character,
  type Project,
  type Scene,
} from "@/lib/types";
import { makeCharacter, makeScene, uid } from "@/lib/factory";
import { estimateSeconds, formatTime, projectSeconds, sceneOffsets } from "@/lib/timing";
import { clientKeys, type Settings } from "@/lib/client/settings";
import { voiceScene } from "@/lib/client/voice";
import { StepTitle } from "./InputPanel";

interface Props {
  project: Project;
  setProject: (p: Project | ((p: Project) => Project)) => void;
  updateScene: (id: string, patch: Partial<Scene>) => void;
  currentScene: number;
  onSeek: (index: number) => void;
  settings: Settings;
  notify: (kind: "info" | "error", text: string) => void;
}

const DIAGRAM_NAMES: Record<string, string> = {
  none: "None (characters only)",
  titleCard: "Title card",
  pipeCompare: "Straight vs looped pipe",
  loopedPipe: "Expansion loops",
  forceArrows: "Force arrows",
  stressMeter: "Stress meter",
  blueprint: "Blueprint",
  splitScreen: "Split-screen compare",
  burst: "Burst / leak / explosion",
  thermometer: "Hot vs cold",
  counter: "Big number counter",
  cracks: "Stress cracks",
  swayTower: "Swaying tower + damper",
  wheelCone: "Cone wheels on rails",
  checklist: "Checklist ticks",
};

export function Storyboard({ project, setProject, updateScene, currentScene, onSeek, settings, notify }: Props) {
  const { starts } = sceneOffsets(project);
  const total = projectSeconds(project);
  const target = project.format === "landscape" ? "2–5 min" : "60–120 s";

  const mutateScenes = (fn: (s: Scene[]) => Scene[]) => setProject((p) => ({ ...p, scenes: fn(p.scenes) }));
  const move = (i: number, d: -1 | 1) =>
    mutateScenes((s) => {
      const j = i + d;
      if (j < 0 || j >= s.length) return s;
      const c = [...s];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const addToBeat = (beat: BeatNumber) =>
    mutateScenes((s) => {
      const lastIdx = s.map((x) => x.beat).lastIndexOf(beat);
      const insertAt = lastIdx === -1 ? s.findIndex((x) => x.beat > beat) : lastIdx + 1;
      const scene = makeScene({ beat, narration: "New line of narration.", characters: [makeCharacter("hero")] });
      const c = [...s];
      c.splice(insertAt === -1 ? c.length : insertAt, 0, scene);
      return c;
    });

  return (
    <section className="panel flex flex-col gap-4 p-4">
      <StepTitle
        n={2}
        title="5-Beat Storyboard & Script"
        right={
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${inRange(total, project.format) ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
            <Timer size={12} className="mr-1 inline" />
            {formatTime(total)} · target {target}
          </span>
        }
      />

      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input className="field font-semibold" value={project.title} onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))} placeholder="Video title" />
        <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-zinc-300">
          <input type="checkbox" checked={project.captions} onChange={(e) => setProject((p) => ({ ...p, captions: e.target.checked }))} />
          Captions
        </label>
        <button
          className="btn-ghost text-xs"
          title="Recalculate every scene's duration from its word count"
          onClick={() => mutateScenes((s) => s.map((x) => ({ ...x, durationSec: estimateSeconds(x.narration, project.styleProfile?.wordsPerMinute ?? 175) })))}
        >
          <Timer size={14} /> Auto-time
        </button>
      </div>

      <div className="flex h-2 overflow-hidden rounded-full bg-white/5">
        {project.scenes.map((s, i) => (
          <button
            key={s.id}
            onClick={() => onSeek(i)}
            className={`${BEAT_COLORS[s.beat]} border-r border-zinc-950/60 ${i === currentScene ? "opacity-100" : "opacity-50 hover:opacity-80"}`}
            style={{ width: `${(s.durationSec / Math.max(1, total)) * 100}%` }}
            title={`Scene ${i + 1}`}
          />
        ))}
      </div>

      {([1, 2, 3, 4, 5] as BeatNumber[]).map((beat) => {
        const scenes = project.scenes.map((s, i) => ({ s, i })).filter(({ s }) => s.beat === beat);
        const beatSec = scenes.reduce((a, { s }) => a + s.durationSec, 0);
        return (
          <div key={beat} className="rounded-xl border border-white/10 bg-black/20">
            <div className="flex items-center gap-2 border-b border-white/5 px-3 py-2">
              <span className={`h-2.5 w-2.5 rounded-full ${BEAT_COLORS[beat]}`} />
              <div className="text-sm font-bold text-zinc-100">
                Beat {beat}: {BEAT_INFO[beat].name}
              </div>
              <div className="hidden text-[11px] text-zinc-500 md:block">
                {BEAT_INFO[beat].range} · {BEAT_INFO[beat].hint}
              </div>
              <div className="ml-auto text-[11px] text-zinc-400">{beatSec.toFixed(1)}s</div>
              <button className="btn-ghost px-2 py-1 text-xs" onClick={() => addToBeat(beat)}>
                <Plus size={12} /> Scene
              </button>
            </div>
            <div className="flex flex-col gap-2 p-2">
              {scenes.length === 0 ? <div className="px-2 py-3 text-xs text-zinc-500">No scenes in this beat yet.</div> : null}
              {scenes.map(({ s, i }) => (
                <SceneCard
                  key={s.id}
                  scene={s}
                  index={i}
                  startSec={starts[i] / project.fps}
                  active={i === currentScene}
                  onChange={(patch) => updateScene(s.id, patch)}
                  onSeek={() => onSeek(i)}
                  onMove={(d) => move(i, d)}
                  onDuplicate={() =>
                    mutateScenes((all) => {
                      const c = [...all];
                      c.splice(i + 1, 0, { ...s, id: uid("sc"), characters: s.characters.map((ch) => ({ ...ch, id: uid("ch") })) });
                      return c;
                    })
                  }
                  onDelete={() => mutateScenes((all) => all.filter((x) => x.id !== s.id))}
                  settings={settings}
                  notify={notify}
                  landscape={project.format === "landscape"}
                />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

const BEAT_COLORS: Record<BeatNumber, string> = {
  1: "bg-rose-400",
  2: "bg-sky-400",
  3: "bg-violet-400",
  4: "bg-orange-400",
  5: "bg-emerald-400",
};

function inRange(sec: number, format: Project["format"]) {
  return format === "landscape" ? sec >= 120 && sec <= 300 : sec >= 60 && sec <= 120;
}

interface CardProps {
  scene: Scene;
  index: number;
  startSec: number;
  active: boolean;
  onChange: (p: Partial<Scene>) => void;
  onSeek: () => void;
  onMove: (d: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  settings: Settings;
  notify: (kind: "info" | "error", text: string) => void;
  landscape: boolean;
}

function SceneCard({ scene, index, startSec, active, onChange, onSeek, onMove, onDuplicate, onDelete, settings, notify, landscape }: CardProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"voice" | "bg" | null>(null);
  const words = scene.narration.split(/\s+/).filter(Boolean).length;

  const setChar = (id: string, patch: Partial<Character>) => onChange({ characters: scene.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

  async function voice() {
    setBusy("voice");
    try {
      onChange(await voiceScene(scene, settings));
    } catch (e) {
      notify("error", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function background() {
    setBusy("bg");
    try {
      const res = await fetch("/api/background", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: scene.headline || scene.narration, landscape, keys: clientKeys(settings) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onChange({ backgroundUrl: data.url });
    } catch (e) {
      notify("error", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={`rounded-lg border p-2.5 transition ${active ? "border-amber-400/70 bg-amber-400/5" : "border-white/10 bg-zinc-900/60"}`}>
      <div className="flex items-start gap-2">
        <button onClick={onSeek} className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/5 text-zinc-300 hover:bg-amber-400 hover:text-zinc-950" title="Jump to scene">
          <Play size={13} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500">
            <span className="font-semibold text-zinc-300">#{index + 1}</span>
            <span>{formatTime(startSec)}</span>
            <span>
              {words} words · {scene.durationSec.toFixed(1)}s
            </span>
            {scene.audioUrl ? <span className="rounded bg-emerald-500/15 px-1 text-emerald-300">voice ✓</span> : null}
            {scene.backgroundUrl ? <span className="rounded bg-sky-500/15 px-1 text-sky-300">bg ✓</span> : null}
            <span className="truncate">{DIAGRAM_NAMES[scene.diagram]}</span>
          </div>
          <textarea
            className="field min-h-[54px] resize-y text-[13px] leading-snug"
            value={scene.narration}
            onChange={(e) => onChange({ narration: e.target.value, audioUrl: undefined })}
            rows={2}
          />
        </div>
        <div className="flex shrink-0 flex-col gap-1">
          <IconBtn title="Move up" onClick={() => onMove(-1)}>
            <ArrowUp size={13} />
          </IconBtn>
          <IconBtn title="Move down" onClick={() => onMove(1)}>
            <ArrowDown size={13} />
          </IconBtn>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-9">
        <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setOpen((o) => !o)}>
          {open ? "Hide" : "Edit"} visuals
        </button>
        <button className="btn-ghost px-2 py-1 text-xs" onClick={voice} disabled={busy !== null} title="Generate voiceover for this scene">
          {busy === "voice" ? <Loader2 size={12} className="animate-spin" /> : <Mic size={12} />} Voice
        </button>
        <button className="btn-ghost px-2 py-1 text-xs" onClick={background} disabled={busy !== null} title="Generate a faint AI background with fal Flux (needs FAL_KEY)">
          {busy === "bg" ? <Loader2 size={12} className="animate-spin" /> : <ImagePlus size={12} />} BG
        </button>
        {scene.backgroundUrl ? (
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => onChange({ backgroundUrl: undefined })}>
            <X size={12} /> BG
          </button>
        ) : null}
        <div className="ml-auto flex gap-1">
          <IconBtn title="Duplicate" onClick={onDuplicate}>
            <Copy size={13} />
          </IconBtn>
          <IconBtn title="Delete" onClick={onDelete}>
            <Trash2 size={13} />
          </IconBtn>
        </div>
      </div>

      {open ? (
        <div className="mt-3 grid gap-3 border-t border-white/5 pt-3 pl-9">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Field label="Duration (s)">
              <input className="field-sm w-full" type="number" step={0.1} min={1.5} max={30} value={scene.durationSec} onChange={(e) => onChange({ durationSec: parseFloat(e.target.value) || 1.5 })} />
            </Field>
            <Field label="Beat">
              <select className="field-sm w-full" value={scene.beat} onChange={(e) => onChange({ beat: parseInt(e.target.value) as BeatNumber })}>
                {[1, 2, 3, 4, 5].map((b) => (
                  <option key={b} value={b}>
                    {b}. {BEAT_INFO[b as BeatNumber].name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Headline">
              <input className="field-sm w-full" value={scene.headline ?? ""} placeholder="e.g. 1,000 LOOPS?!" onChange={(e) => onChange({ headline: e.target.value || undefined })} />
            </Field>
            <Field label="Transition in">
              <Select value={scene.transition} options={TRANSITIONS} onChange={(v) => onChange({ transition: v })} />
            </Field>
            <Field label="Prop / diagram">
              <select className="field-sm w-full" value={scene.diagram} onChange={(e) => onChange({ diagram: e.target.value as Scene["diagram"] })}>
                {DIAGRAMS.map((d) => (
                  <option key={d} value={d}>
                    {DIAGRAM_NAMES[d]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Diagram label 1">
              <input className="field-sm w-full" value={scene.diagramLabels[0]} onChange={(e) => onChange({ diagramLabels: [e.target.value, scene.diagramLabels[1]] })} />
            </Field>
            <Field label="Diagram label 2">
              <input className="field-sm w-full" value={scene.diagramLabels[1]} onChange={(e) => onChange({ diagramLabels: [scene.diagramLabels[0], e.target.value] })} />
            </Field>
            <Field label={`Physics intensity ${Math.round(scene.intensity * 100)}%`}>
              <input type="range" min={0} max={1} step={0.05} value={scene.intensity} onChange={(e) => onChange({ intensity: parseFloat(e.target.value) })} className="w-full accent-amber-400" />
            </Field>
            <Field label="Camera move">
              <Select value={scene.camera} options={CAMERA_MOVES} onChange={(v) => onChange({ camera: v })} />
            </Field>
            <Field label={`Zoom ${scene.zoom.toFixed(2)}×`}>
              <input type="range" min={0.7} max={1.6} step={0.05} value={scene.zoom} onChange={(e) => onChange({ zoom: parseFloat(e.target.value) })} className="w-full accent-amber-400" />
            </Field>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="label mb-0">Characters</span>
              <button className="btn-ghost ml-auto px-2 py-0.5 text-[11px]" disabled={scene.characters.length >= 3} onClick={() => onChange({ characters: [...scene.characters, makeCharacter("hero")] })}>
                <UserPlus size={12} /> Hero
              </button>
              <button className="btn-ghost px-2 py-0.5 text-[11px]" disabled={scene.characters.length >= 3} onClick={() => onChange({ characters: [...scene.characters, makeCharacter("rival", { speaking: false })] })}>
                <UserPlus size={12} /> Rival
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {scene.characters.map((c) => (
                <div key={c.id} className="grid grid-cols-2 items-end gap-2 rounded-md bg-white/5 p-2 md:grid-cols-[1fr_1fr_1fr_1fr_1.2fr_auto_auto_auto]">
                  <Field label="Name">
                    <input className="field-sm w-full" value={c.name} onChange={(e) => setChar(c.id, { name: e.target.value })} />
                  </Field>
                  <Field label="Expression">
                    <Select value={c.emotion} options={EMOTIONS} onChange={(v) => setChar(c.id, { emotion: v })} />
                  </Field>
                  <Field label="Pose / action">
                    <Select value={c.action} options={ACTIONS} onChange={(v) => setChar(c.id, { action: v })} />
                  </Field>
                  <Field label="Accessory">
                    <Select value={c.accessory} options={ACCESSORIES} onChange={(v) => setChar(c.id, { accessory: v })} />
                  </Field>
                  <Field label={`Position ${Math.round(c.x * 100)}%`}>
                    <input type="range" min={0} max={1} step={0.02} value={c.x} onChange={(e) => setChar(c.id, { x: parseFloat(e.target.value) })} className="w-full accent-amber-400" />
                  </Field>
                  <button className="btn-ghost px-2 py-1 text-[11px]" onClick={() => setChar(c.id, { facing: c.facing === "left" ? "right" : "left" })} title="Flip direction">
                    {c.facing === "left" ? "← faces" : "faces →"}
                  </button>
                  <label className="flex items-center gap-1 text-[11px] text-zinc-300" title="Mouth moves with the narration">
                    <input type="checkbox" checked={c.speaking} onChange={(e) => setChar(c.id, { speaking: e.target.checked })} /> talks
                  </label>
                  <IconBtn title="Remove character" onClick={() => onChange({ characters: scene.characters.filter((x) => x.id !== c.id) })}>
                    <Trash2 size={12} />
                  </IconBtn>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-0.5 block truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{label}</span>
      {children}
    </label>
  );
}

function Select<T extends string>({ value, options, onChange }: { value: T; options: readonly T[]; onChange: (v: T) => void }) {
  return (
    <select className="field-sm w-full" value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function IconBtn({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button title={title} aria-label={title} onClick={onClick} className="flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-100">
      {children}
    </button>
  );
}
