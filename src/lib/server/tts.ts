import "server-only";
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fal } from "@fal-ai/client";
import { downloadToMedia, ensureDirs, MEDIA_DIR, mediaUrl, newMediaName, wavDuration } from "./media";

export type TtsProvider = "kokoro" | "f5" | "local";

export interface TtsRequest {
  text: string;
  provider: TtsProvider;
  voice?: string;
  speed?: number;
  refAudioUrl?: string;
}

export interface TtsResult {
  url: string;
  durationSec: number | null;
  provider: TtsProvider;
}

async function durationOf(file: string) {
  try {
    return wavDuration(await fs.readFile(file));
  } catch {
    return null;
  }
}

async function viaKokoro(req: TtsRequest, key: string): Promise<TtsResult> {
  fal.config({ credentials: key });
  const result = await fal.subscribe("fal-ai/kokoro/american-english", {
    input: { prompt: req.text, voice: (req.voice || "am_adam") as "am_adam", speed: req.speed ?? 1.1 },
  });
  const url = (result.data as { audio?: { url?: string } }).audio?.url;
  if (!url) throw new Error("Kokoro returned no audio");
  const saved = await downloadToMedia(url, ".wav");
  return { url: saved.url, durationSec: await durationOf(saved.file), provider: "kokoro" };
}

async function viaF5(req: TtsRequest, key: string): Promise<TtsResult> {
  if (!req.refAudioUrl) throw new Error("F5-TTS needs a reference voice URL (Settings → F5 reference audio URL)");
  fal.config({ credentials: key });
  const result = await fal.subscribe("fal-ai/f5-tts", {
    input: { gen_text: req.text, ref_audio_url: req.refAudioUrl, model_type: "F5-TTS", remove_silence: true },
  });
  const url = (result.data as { audio_url?: { url?: string } }).audio_url?.url;
  if (!url) throw new Error("F5-TTS returned no audio");
  const saved = await downloadToMedia(url, ".wav");
  return { url: saved.url, durationSec: await durationOf(saved.file), provider: "f5" };
}

function run(cmd: string, args: string[], input?: string) {
  return new Promise<void>((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: [input ? "pipe" : "ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr?.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} failed (${code}) ${err.slice(0, 200)}`))));
    if (input && p.stdin) {
      p.stdin.write(input);
      p.stdin.end();
    }
  });
}

/** Offline TTS using whatever the OS ships with. */
async function viaLocal(req: TtsRequest): Promise<TtsResult> {
  await ensureDirs();
  const name = newMediaName(".wav");
  const file = path.join(MEDIA_DIR, name);
  const rate = req.speed ?? 1.1;
  const attempts: [string, () => Promise<void>][] = [];
  if (process.platform === "win32") {
    const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.Rate = ${Math.round((rate - 1) * 6)}; $s.SetOutputToWaveFile('${file.replace(/'/g, "''")}'); $s.Speak([Console]::In.ReadToEnd()); $s.Dispose()`;
    attempts.push(["powershell System.Speech", () => run("powershell", ["-NoProfile", "-Command", ps], req.text)]);
  } else if (process.platform === "darwin") {
    attempts.push(["say", () => run("say", ["-r", String(Math.round(185 * rate)), "-o", file, "--data-format=LEI16@22050", req.text])]);
  }
  attempts.push(["espeak-ng", () => run("espeak-ng", ["-s", String(Math.round(170 * rate)), "-w", file, req.text])]);
  attempts.push(["espeak", () => run("espeak", ["-s", String(Math.round(170 * rate)), "-w", file, req.text])]);
  attempts.push(["pico2wave", () => run("pico2wave", ["-w", file, req.text])]);

  const errors: string[] = [];
  for (const [label, fn] of attempts) {
    try {
      await fn();
      const stat = await fs.stat(file).catch(() => null);
      if (stat && stat.size > 44) return { url: mediaUrl(name), durationSec: await durationOf(file), provider: "local" };
    } catch (e) {
      errors.push(`${label}: ${(e as Error).message}`);
    }
  }
  throw new Error(
    "No local TTS engine found. Install espeak-ng (Linux), or use macOS/Windows built-in voices, or add a FAL_KEY for Kokoro. Preview still works with your browser's voice. " +
      errors.join(" | "),
  );
}

export async function synthesize(req: TtsRequest, falKey: string): Promise<TtsResult> {
  if (!req.text.trim()) throw new Error("Empty narration");
  if (req.provider === "kokoro") {
    if (!falKey) throw new Error("Kokoro needs a FAL_KEY");
    return viaKokoro(req, falKey);
  }
  if (req.provider === "f5") {
    if (!falKey) throw new Error("F5-TTS needs a FAL_KEY");
    return viaF5(req, falKey);
  }
  return viaLocal(req);
}

export async function generateBackground(prompt: string, falKey: string, landscape: boolean) {
  if (!falKey) throw new Error("Background generation needs a FAL_KEY");
  fal.config({ credentials: falKey });
  const result = await fal.subscribe("fal-ai/flux/schnell", {
    input: {
      prompt: `${prompt}. Simple hand-drawn doodle sketch on paper, minimal, lots of empty space, no text, light colors`,
      image_size: landscape ? "landscape_16_9" : "portrait_16_9",
      num_images: 1,
    },
  });
  const url = (result.data as { images?: { url?: string }[] }).images?.[0]?.url;
  if (!url) throw new Error("Flux returned no image");
  const saved = await downloadToMedia(url, ".jpg");
  return { url: saved.url };
}
