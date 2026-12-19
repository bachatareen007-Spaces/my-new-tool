"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Save, X } from "lucide-react";
import { KOKORO_VOICES, type Settings, type VoiceMode } from "@/lib/client/settings";

interface Props {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  update: (p: Partial<Settings>) => void;
}

export function SettingsDrawer({ open, onClose, settings, update }: Props) {
  const [env, setEnv] = useState<{ anthropic: boolean; openai: boolean; fal: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const refreshEnv = () =>
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setEnv(d.env))
      .catch(() => setEnv(null));
  useEffect(() => {
    if (open) refreshEnv();
  }, [open]);

  const typed = {
    ANTHROPIC_API_KEY: settings.anthropicKey.trim(),
    OPENAI_API_KEY: settings.openaiKey.trim(),
    FAL_KEY: settings.falKey.trim(),
  };
  const hasTyped = Object.values(typed).some(Boolean);

  async function saveToEnv() {
    setSaving(true);
    setSaveMsg(null);
    try {
      const body = Object.fromEntries(Object.entries(typed).filter(([, v]) => v));
      const res = await fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      // The server now holds the keys; drop the browser copies.
      update({ anthropicKey: "", openaiKey: "", falKey: "" });
      setSaveMsg({ ok: true, text: `Saved ${data.saved.join(", ")} to .env.local. They stay after restarts and are git-ignored.` });
      refreshEnv();
    } catch (e) {
      setSaveMsg({ ok: false, text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function clearEnvKey(key: "ANTHROPIC_API_KEY" | "OPENAI_API_KEY" | "FAL_KEY") {
    const res = await fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [key]: "" }) });
    if (res.ok) {
      setSaveMsg({ ok: true, text: `Removed ${key} from .env.local.` });
      refreshEnv();
    }
  }

  return (
    <div className={`fixed inset-0 z-40 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-black/60 transition-opacity ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
      <aside
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col gap-5 overflow-y-auto border-l border-white/10 bg-zinc-950 p-5 shadow-2xl transition-transform ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center">
          <h2 className="font-display text-xl text-white">API keys &amp; voice</h2>
          <button className="btn-ghost ml-auto px-2" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-zinc-400">
          Every key is optional. Type a key and press <b>Save keys to .env.local</b> to keep it on this computer across restarts (the file is git-ignored). Until you save, typed keys live in this browser&apos;s localStorage and are sent only to your own local server.
        </p>

        <KeyField label="ANTHROPIC_API_KEY" hint="Claude writes the script & scene JSON" value={settings.anthropicKey} onChange={(v) => update({ anthropicKey: v })} env={env?.anthropic} onClearEnv={() => clearEnvKey("ANTHROPIC_API_KEY")} />
        <KeyField label="OPENAI_API_KEY" hint="Used when no Anthropic key is set" value={settings.openaiKey} onChange={(v) => update({ openaiKey: v })} env={env?.openai} onClearEnv={() => clearEnvKey("OPENAI_API_KEY")} />
        <KeyField label="FAL_KEY" hint="Kokoro / F5 voiceover and Flux backgrounds" value={settings.falKey} onChange={(v) => update({ falKey: v })} env={env?.fal} onClearEnv={() => clearEnvKey("FAL_KEY")} />

        <div>
          <button className="btn-primary w-full" onClick={saveToEnv} disabled={!hasTyped || saving}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save keys to .env.local
          </button>
          <p className="mt-1 text-[11px] text-zinc-500">Writes only the keys you typed into the project&apos;s .env.local (git-ignored) and removes them from this browser. Works from localhost only.</p>
          {saveMsg ? <p className={`mt-1 text-xs ${saveMsg.ok ? "text-emerald-300" : "text-red-300"}`}>{saveMsg.text}</p> : null}
        </div>

        <div className="border-t border-white/10 pt-4">
          <label className="label">Voiceover engine</label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["browser", "Browser voice", "Preview only (Web Speech)"],
                ["local", "Local TTS", "OS voice → WAV, works in export"],
                ["kokoro", "fal Kokoro", "Natural AI voice (FAL_KEY)"],
                ["f5", "fal F5-TTS", "Voice clone (FAL_KEY + ref)"],
              ] as [VoiceMode, string, string][]
            ).map(([m, name, desc]) => (
              <button
                key={m}
                onClick={() => update({ voiceMode: m })}
                className={`rounded-xl border p-2.5 text-left ${settings.voiceMode === m ? "border-amber-400 bg-amber-400/10" : "border-white/10 bg-white/5 hover:bg-white/10"}`}
              >
                <div className="text-sm font-semibold text-zinc-100">{name}</div>
                <div className="text-[11px] text-zinc-400">{desc}</div>
              </button>
            ))}
          </div>
        </div>

        {settings.voiceMode === "kokoro" ? (
          <div>
            <label className="label">Kokoro voice</label>
            <select className="field" value={settings.kokoroVoice} onChange={(e) => update({ kokoroVoice: e.target.value })}>
              {KOKORO_VOICES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {settings.voiceMode === "f5" ? (
          <div>
            <label className="label">F5 reference audio URL</label>
            <input className="field" placeholder="https://…/my-voice.wav" value={settings.f5RefAudioUrl} onChange={(e) => update({ f5RefAudioUrl: e.target.value })} />
            <p className="mt-1 text-[11px] text-zinc-500">A public 5–15 s clip of the voice to clone.</p>
          </div>
        ) : null}

        <div>
          <label className="label">Narration speed · {settings.speed.toFixed(2)}×</label>
          <input type="range" min={0.8} max={1.5} step={0.05} value={settings.speed} onChange={(e) => update({ speed: parseFloat(e.target.value) })} className="w-full accent-amber-400" />
        </div>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={settings.fitToAudio} onChange={(e) => update({ fitToAudio: e.target.checked })} />
          Fit scene durations to the generated audio
        </label>
      </aside>
    </div>
  );
}

function KeyField({ label, hint, value, onChange, env, onClearEnv }: { label: string; hint: string; value: string; onChange: (v: string) => void; env?: boolean; onClearEnv: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="flex items-center">
        <label className="label">{label}</label>
        {env ? (
          <span className="mb-1 ml-auto flex items-center gap-1">
            <span className="rounded bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-300">saved in .env.local</span>
            <button className="text-[10px] text-zinc-500 underline hover:text-red-300" onClick={onClearEnv}>
              remove
            </button>
          </span>
        ) : null}
      </div>
      <div className="relative">
        <input className="field pr-9 font-mono" type={show ? "text" : "password"} placeholder={env ? "Using server key" : "Not set"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
        <button className="absolute right-2 top-2 text-zinc-500 hover:text-zinc-200" onClick={() => setShow((s) => !s)} aria-label="Toggle visibility">
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      <p className="mt-1 text-[11px] text-zinc-500">{hint}</p>
    </div>
  );
}
