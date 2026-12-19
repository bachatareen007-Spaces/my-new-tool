// Synthesises the studio's sound effects and music bed as plain WAV files.
// No network, no dependencies: `node scripts/generate-audio.mjs`
// Output: public/audio/*.wav (committed, so a fresh clone works offline).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const SR = 44100;
const OUT = path.join(process.cwd(), "public", "audio");
mkdirSync(OUT, { recursive: true });

// Deterministic noise so regenerating gives identical files.
let seed = 1234567;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const noise = () => rnd() * 2 - 1;

function wav(name, samples) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const norm = peak > 0 ? 0.89 / peak : 1;
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * norm)) * 32767), 44 + i * 2));
  writeFileSync(path.join(OUT, `${name}.wav`), buf);
  console.log(`${name}.wav  ${(samples.length / SR).toFixed(2)}s`);
}

const make = (sec, fn) => {
  const n = Math.round(sec * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / SR, i);
  return Array.from(out);
};

// One-pole low-pass with a time-varying cutoff.
function lowpass(samples, cutoffAt) {
  let y = 0;
  return samples.map((x, i) => {
    const fc = cutoffAt(i / SR);
    const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
    y += a * (x - y);
    return y;
  });
}
const highpass = (samples, fc) => {
  const lp = lowpass(samples, () => fc);
  return samples.map((x, i) => x - lp[i]);
};

// whoosh: band-swept noise with a rise/fall envelope
{
  const dur = 0.45;
  const raw = make(dur, () => noise());
  const swept = lowpass(raw, (t) => 400 + 5200 * Math.sin(Math.PI * Math.min(1, t / dur)));
  const hp = highpass(swept, 180);
  wav("whoosh", hp.map((s, i) => s * Math.pow(Math.sin(Math.PI * Math.min(1, i / SR / dur)), 1.6)));
}

// pop: quick downward pitch blip
{
  let ph = 0;
  wav(
    "pop",
    make(0.14, (t) => {
      const f = 220 + 900 * Math.exp(-t * 45);
      ph += (2 * Math.PI * f) / SR;
      return Math.sin(ph) * Math.exp(-t * 32) * (t < 0.002 ? t / 0.002 : 1);
    }),
  );
}

// tick: woody clock tick
{
  const body = make(0.06, (t) => (Math.sin(2 * Math.PI * 1900 * t) * 0.7 + Math.sin(2 * Math.PI * 3100 * t) * 0.3) * Math.exp(-t * 110));
  const click = highpass(make(0.06, (t) => noise() * Math.exp(-t * 400)), 2000);
  wav("tick", body.map((s, i) => s + click[i] * 0.5));
}

// boom: deep impact with a noisy tail and soft saturation
{
  let ph = 0;
  const sub = make(1.6, (t) => {
    const f = 38 + 70 * Math.exp(-t * 9);
    ph += (2 * Math.PI * f) / SR;
    return Math.sin(ph) * Math.exp(-t * 2.6);
  });
  const rumble = lowpass(make(1.6, () => noise()), (t) => 900 * Math.exp(-t * 2.5) + 80).map((s, i) => s * Math.exp(-(i / SR) * 3) * 1.8);
  wav("boom", sub.map((s, i) => Math.tanh((s + rumble[i]) * 1.8)));
}

// snap: sharp crack, like steel or a weld giving way
{
  const crack = highpass(make(0.35, (t) => noise() * (Math.exp(-t * 60) + 0.25 * Math.exp(-Math.abs(t - 0.05) * 140))), 1500);
  const ring = make(0.35, (t) => Math.sin(2 * Math.PI * 2650 * t) * 0.25 * Math.exp(-t * 18));
  wav("snap", crack.map((s, i) => s + ring[i]));
}

// music bed: 8-second seamless loop, 120 BPM, A minor  (Am F C G)
{
  const bpm = 120;
  const beat = 60 / bpm;
  const bars = 4;
  const len = bars * 4 * beat;
  const chords = [
    [220.0, 261.63, 329.63],
    [174.61, 220.0, 261.63],
    [261.63, 329.63, 392.0],
    [196.0, 246.94, 293.66],
  ];
  const bass = [110.0, 87.31, 130.81, 98.0];
  const hats = lowpass(make(len, () => noise()), () => 9000);
  const hatHp = highpass(hats, 6000);
  wav(
    "music-bed",
    make(len, (t, i) => {
      const bar = Math.floor(t / (4 * beat)) % bars;
      const tb = t % beat; // time since beat
      const t8 = t % (beat / 2);
      const inBar = t % (4 * beat);
      // soft kick on every beat
      const kick = Math.sin(2 * Math.PI * (50 + 60 * Math.exp(-tb * 30)) * tb) * Math.exp(-tb * 9) * 0.55;
      // pad: detuned sines, slow swell inside each bar, faded at bar edges for a clean loop
      const swell = Math.sin(Math.PI * (inBar / (4 * beat))) ** 0.6;
      let pad = 0;
      for (const f of chords[bar]) pad += Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.003 * t);
      pad *= 0.06 * swell;
      // pulsing bass on 8th notes
      const b = Math.sin(2 * Math.PI * bass[bar] * t) * Math.exp(-t8 * 7) * 0.22;
      // quiet off-beat hats
      const offbeat = (t + beat / 2) % beat;
      const hat = hatHp[i] * Math.exp(-offbeat * 60) * 0.18;
      return kick + pad + b + hat;
    }),
  );
}
