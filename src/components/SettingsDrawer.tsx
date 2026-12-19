"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, X } from "lucide-react";
import { KOKORO_VOICES, type Settings, type VoiceMode } from "@/lib/client/settings";

interface Props {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  update: (p: Partial<Settings>) => void;
}

export function SettingsDrawer({ open, onClose, settings, update }: Props) {
  const [env, setEnv] = useState<{ anthropic: boolean; openai: boolean; fal: boolean } | null>(null);
  useEffect(() => {
    if (!open) return;
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setEnv(d.env))
      .catch(() => setEnv(null));
  }, [open]);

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
          Every key is optional. Keys typed here are stored in this browser&apos;s localStorage and sent only to your own local server. You can also put them in{" "}
          <code className="text-zinc-200">.env.local</code> (see <code className="text-zinc-200">.env.example</code>), which keeps them out of the browser.
        </p>

        <KeyField label="ANTHROPIC_API_KEY" hint="Claude writes the script & scene JSON" value={settings.anthropicKey} onChange={(v) => update({ anthropicKey: v })} env={env?.anthropic} />
        <KeyField label="OPENAI_API_KEY" hint="Used when no Anthropic key is set" value={settings.openaiKey} onChange={(v) => update({ openaiKey: v })} env={env?.openai} />
        <KeyField label="FAL_KEY" hint="Kokoro / F5 voiceover and Flux backgrounds" value={settings.falKey} onChange={(v) => update({ falKey: v })} env={env?.fal} />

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

function KeyField({ label, hint, value, onChange, env }: { label: string; hint: string; value: string; onChange: (v: string) => void; env?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="flex items-center">
        <label className="label">{label}</label>
        {env ? <span className="mb-1 ml-auto rounded bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-300">set in .env.local</span> : null}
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
