"use client";

import { Music, Music2, Volume2, VolumeX } from "lucide-react";
import type { AudioMix } from "@/lib/types";

interface Props {
  audio: AudioMix;
  onChange: (patch: Partial<AudioMix>) => void;
}

/** Studio toolbar: background music + sound-effect levels (used in preview and MP4 export). */
export function AudioToolbar({ audio, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-1">
      <Channel
        label="Music"
        on={audio.music}
        volume={audio.musicVolume}
        iconOn={<Music size={15} />}
        iconOff={<Music2 size={15} className="opacity-40" />}
        onToggle={() => onChange({ music: !audio.music })}
        onVolume={(v) => onChange({ musicVolume: v, music: v > 0 ? true : audio.music })}
      />
      <span className="h-5 w-px bg-white/10" />
      <Channel
        label="SFX"
        on={audio.sfx}
        volume={audio.sfxVolume}
        iconOn={<Volume2 size={15} />}
        iconOff={<VolumeX size={15} className="opacity-40" />}
        onToggle={() => onChange({ sfx: !audio.sfx })}
        onVolume={(v) => onChange({ sfxVolume: v, sfx: v > 0 ? true : audio.sfx })}
      />
    </div>
  );
}

function Channel({
  label,
  on,
  volume,
  iconOn,
  iconOff,
  onToggle,
  onVolume,
}: {
  label: string;
  on: boolean;
  volume: number;
  iconOn: React.ReactNode;
  iconOff: React.ReactNode;
  onToggle: () => void;
  onVolume: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={onToggle}
        className={`flex h-7 items-center gap-1 rounded-md px-1.5 text-xs font-semibold ${on ? "text-zinc-100 hover:bg-white/10" : "text-zinc-500 hover:bg-white/10"}`}
        title={on ? `Mute ${label.toLowerCase()}` : `Unmute ${label.toLowerCase()}`}
        aria-pressed={!on}
      >
        {on ? iconOn : iconOff}
        {label}
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(volume * 100)}
        onChange={(e) => onVolume(parseInt(e.target.value) / 100)}
        className="w-20 accent-amber-400"
        aria-label={`${label} volume`}
        disabled={!on}
      />
      <span className="w-8 text-right text-[11px] tabular-nums text-zinc-400">{on ? `${Math.round(volume * 100)}%` : "off"}</span>
    </div>
  );
}
