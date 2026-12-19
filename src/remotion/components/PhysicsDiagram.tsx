import React from "react";
import { interpolate, interpolateColors, random, spring } from "remotion";
import type { DiagramType } from "../../lib/types";
import type { Theme } from "../../lib/themes";

export const DIAGRAM_W = 800;
export const DIAGRAM_H = 700;

export interface PhysicsDiagramProps {
  type: DiagramType;
  labels: [string, string];
  intensity: number;
  frame: number;
  fps: number;
  durationInFrames: number;
  theme: Theme;
}

const MARKER = "Permanent Marker, Montserrat, sans-serif";
const BOLD = "Montserrat, Arial Black, sans-serif";

interface Ctx {
  f: number;
  fps: number;
  dur: number;
  p: number; // 0..1 progress through the scene
  k: number; // intensity 0..1
  t: Theme;
  labels: [string, string];
}

/** Shrink a label's font size so it fits `maxWidth` (rough per-character width). */
export function fitSize(text: string, size: number, maxWidth: number, charW = 0.62) {
  return Math.min(size, maxWidth / Math.max(1, text.length * charW));
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const Label: React.FC<{ x: number; y: number; text: string; size?: number; color: string; anchor?: "start" | "middle" | "end"; rotate?: number; pop?: number; font?: string; maxWidth?: number }> = ({
  x,
  y,
  text,
  size = 44,
  color,
  anchor = "middle",
  rotate = 0,
  pop = 1,
  font = MARKER,
  maxWidth = 760,
}) =>
  text ? (
    <text
      transform={`translate(${x} ${y}) rotate(${rotate}) scale(${pop})`}
      textAnchor={anchor}
      fontSize={fitSize(text, size, maxWidth, font === BOLD ? 0.72 : 0.6)}
      fontFamily={font}
      fontWeight={font === BOLD ? 900 : 400}
      fill={color}
      dominantBaseline="middle"
    >
      {text}
    </text>
  ) : null;

const Pipe: React.FC<{ d: string; fill: string; ink: string; width?: number; dash?: number; dashOffset?: number }> = ({ d, fill, ink, width = 30, dash, dashOffset }) => (
  <g strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d={d} stroke={ink} strokeWidth={width} strokeDasharray={dash} strokeDashoffset={dashOffset} />
    <path d={d} stroke={fill} strokeWidth={width - 11} strokeDasharray={dash} strokeDashoffset={dashOffset} />
    <path d={d} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={4} transform="translate(0 -5)" strokeDasharray={dash} strokeDashoffset={dashOffset} />
  </g>
);

const Anchor: React.FC<{ x: number; y: number; ink: string; fill: string }> = ({ x, y, ink, fill }) => (
  <g>
    <rect x={x - 22} y={y - 34} width={44} height={68} rx={4} fill={fill} stroke={ink} strokeWidth={5} />
    {[0, 1, 2].map((i) => (
      <line key={i} x1={x - 22} y1={y + 34 + i * 0} x2={x - 36 + i * 22} y2={y + 52} stroke={ink} strokeWidth={4} />
    ))}
  </g>
);

const HeatWaves: React.FC<{ x: number; y: number; w: number; amount: number; color: string; f: number }> = ({ x, y, w, amount, color, f }) => {
  if (amount <= 0.02) return null;
  const n = Math.max(2, Math.round(w / 70));
  return (
    <g stroke={color} strokeWidth={5} fill="none" strokeLinecap="round" opacity={clamp01(amount * 1.4)}>
      {Array.from({ length: n }).map((_, i) => {
        const cx = x + (i + 0.5) * (w / n);
        const rise = ((f * 2 + i * 23) % 60) * amount;
        return <path key={i} d={`M ${cx} ${y - rise} q 10 -14 0 -28 q -10 -14 0 -28`} opacity={1 - ((f * 2 + i * 23) % 60) / 70} />;
      })}
    </g>
  );
};

const Frost: React.FC<{ x: number; y: number; w: number; amount: number; color: string; f: number }> = ({ x, y, w, amount, color, f }) => {
  if (amount <= 0.02) return null;
  const n = Math.max(2, Math.round(w / 80));
  return (
    <g stroke={color} strokeWidth={4} strokeLinecap="round" opacity={clamp01(amount * 1.4)}>
      {Array.from({ length: n }).map((_, i) => {
        const cx = x + (i + 0.5) * (w / n) + Math.sin(f * 0.05 + i) * 10;
        const cy = y + ((f * 1.2 + i * 31) % 50) * 0.6;
        const r = 10 * amount + 4;
        return (
          <g key={i} transform={`translate(${cx} ${cy}) rotate(${f * 2 + i * 30})`}>
            <line x1={-r} y1={0} x2={r} y2={0} />
            <line x1={-r / 2} y1={-r * 0.87} x2={r / 2} y2={r * 0.87} />
            <line x1={-r / 2} y1={r * 0.87} x2={r / 2} y2={-r * 0.87} />
          </g>
        );
      })}
    </g>
  );
};

const Crack: React.FC<{ x: number; y: number; grow: number; color: string; seed: string; scale?: number }> = ({ x, y, grow, color, seed, scale = 1 }) => {
  if (grow <= 0) return null;
  const pts: string[] = [`M ${x} ${y}`];
  let cx = x;
  let cy = y;
  for (let i = 0; i < 6; i++) {
    cx += (random(`${seed}x${i}`) - 0.5) * 34 * scale;
    cy += (14 + random(`${seed}y${i}`) * 12) * scale * (i % 2 === 0 ? 1 : -0.4);
    pts.push(`L ${cx} ${cy}`);
  }
  const d = pts.join(" ");
  return <path d={d} stroke={color} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={300} strokeDashoffset={300 - 300 * clamp01(grow)} />;
};

function Check({ x, y, s, color, draw }: { x: number; y: number; s: number; color: string; draw: number }) {
  return (
    <path
      d={`M ${x - s * 0.5} ${y} L ${x - s * 0.1} ${y + s * 0.4} L ${x + s * 0.6} ${y - s * 0.5}`}
      stroke={color}
      strokeWidth={s * 0.18}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={s * 2.2}
      strokeDashoffset={s * 2.2 * (1 - clamp01(draw))}
    />
  );
}

function Cross({ x, y, s, color, draw }: { x: number; y: number; s: number; color: string; draw: number }) {
  const a = clamp01(draw * 2);
  const b = clamp01(draw * 2 - 1);
  return (
    <g stroke={color} strokeWidth={s * 0.18} strokeLinecap="round">
      <line x1={x - s / 2} y1={y - s / 2} x2={x - s / 2 + s * a} y2={y - s / 2 + s * a} />
      {b > 0 && <line x1={x + s / 2} y1={y - s / 2} x2={x + s / 2 - s * b} y2={y - s / 2 + s * b} />}
    </g>
  );
}

/** Expansion-loop pipe path: straight runs with U-shaped loops. */
function loopPath(x0: number, x1: number, y: number, loops: number, height: number, width: number) {
  const seg = (x1 - x0) / loops;
  let d = `M ${x0} ${y}`;
  for (let i = 0; i < loops; i++) {
    const sx = x0 + i * seg;
    const mid = sx + seg / 2;
    d += ` L ${mid - width / 2} ${y} L ${mid - width / 2} ${y - height} L ${mid + width / 2} ${y - height} L ${mid + width / 2} ${y}`;
  }
  d += ` L ${x1} ${y}`;
  return d;
}

// ─────────────────────────────────────────────────────────────── diagrams

const TitleCard: React.FC<Ctx> = ({ f, fps, t, labels }) => {
  const a = spring({ frame: f, fps, config: { damping: 9, stiffness: 140 } });
  const b = spring({ frame: f - 14, fps, config: { damping: 8, stiffness: 160 } });
  const under = clamp01((f - 6) / 14);
  return (
    <g>
      <Label x={400} y={260} text={labels[0] || ""} size={120} color={t.ink} pop={a} font={BOLD} />
      <path d="M 150 340 Q 400 320 650 345" stroke={t.red} strokeWidth={14} fill="none" strokeLinecap="round" strokeDasharray={520} strokeDashoffset={520 * (1 - under)} />
      {labels[1] ? (
        <g transform={`translate(400 470) rotate(-8) scale(${b})`}>
          <rect x={-230} y={-70} width={460} height={140} rx={16} fill="none" stroke={t.red} strokeWidth={10} />
          <Label x={0} y={4} text={labels[1]} size={86} color={t.red} font={BOLD} maxWidth={420} />
        </g>
      ) : null}
    </g>
  );
};

const PipeCompare: React.FC<Ctx> = ({ f, p, k, t, labels }) => {
  // thermal cycle: +1 hot, -1 cold
  const cycle = Math.sin(f * 0.09 + 0.3);
  const heat = Math.max(0, cycle) * k;
  const cold = Math.max(0, -cycle) * k;
  const hotColor = interpolateColors(heat, [0, 1], [t.soft, t.red]);
  const pipeColor = cold > heat ? interpolateColors(cold, [0, 1], [t.soft, t.blue]) : hotColor;
  const failing = k >= 0.7;
  const bow = (heat * 70 - cold * 10) * (failing ? 1.2 : 0.6);
  const yA = 200;
  const yB = 520;
  const straight = `M 110 ${yA} Q 400 ${yA - bow * 2} 690 ${yA}`;
  const loopW = 120 + (heat - cold) * 60;
  const looped = loopPath(110, 690, yB, 1, 150 + (heat - cold) * 10, loopW);
  const crack = failing ? clamp01((p - 0.45) * 3) : 0;
  const verdict = clamp01((p - 0.6) * 4);
  return (
    <g>
      <Label x={110} y={70} text={labels[0] || "STRAIGHT"} size={44} color={t.ink} anchor="start" />
      <Label x={110} y={318} text={labels[1] || "LOOPED"} size={44} color={t.ink} anchor="start" />
      <HeatWaves x={150} y={yA - 30 - bow} w={500} amount={heat} color={t.red} f={f} />
      <Frost x={150} y={yA - 70} w={500} amount={cold} color={t.blue} f={f} />
      <Pipe d={straight} fill={pipeColor} ink={t.ink} />
      <Anchor x={100} y={yA} ink={t.ink} fill={t.bg2} />
      <Anchor x={700} y={yA} ink={t.ink} fill={t.bg2} />
      {failing && (
        <>
          <Crack x={150} y={yA - 10} grow={crack} color={t.red} seed="ca" />
          <Crack x={650} y={yA - 10} grow={crack} color={t.red} seed="cb" />
          {heat > 0.3 &&
            [-1, 1].map((s) => (
              <path key={s} d={`M ${400 + s * 230} ${yA - bow - 10} l ${-s * 60} 0`} stroke={t.red} strokeWidth={9} markerEnd="url(#arrowRed)" strokeLinecap="round" />
            ))}
        </>
      )}
      <HeatWaves x={150} y={yB - 170} w={500} amount={heat * 0.6} color={t.red} f={f} />
      <Frost x={150} y={yB - 220} w={500} amount={cold * 0.6} color={t.blue} f={f} />
      <Pipe d={looped} fill={interpolateColors(heat - cold, [-1, 0, 1], [t.blue, t.green, t.red])} ink={t.ink} />
      <Anchor x={100} y={yB} ink={t.ink} fill={t.bg2} />
      <Anchor x={700} y={yB} ink={t.ink} fill={t.bg2} />
      {/* flex arrows on the loop */}
      <g stroke={t.green} strokeWidth={6} strokeLinecap="round" opacity={0.85}>
        <path d={`M ${400 - loopW / 2 - 30} ${yB - 75} l -24 0 m 0 0 l 10 -10 m -10 10 l 10 10`} fill="none" />
        <path d={`M ${400 + loopW / 2 + 30} ${yB - 75} l 24 0 m 0 0 l -10 -10 m 10 10 l -10 10`} fill="none" />
      </g>
      {verdict > 0 && (
        <>
          {failing ? <Cross x={740} y={90} s={70} color={t.red} draw={verdict} /> : null}
          <Check x={740} y={330} s={70} color={t.green} draw={verdict} />
        </>
      )}
    </g>
  );
};

const LoopedPipe: React.FC<Ctx> = ({ f, p, k, t, labels }) => {
  const draw = clamp01(f / 40);
  const flex = Math.sin(f * 0.12) * k;
  const rows = [190, 420, 650];
  const total = 2400;
  return (
    <g>
      {rows.map((y, r) => {
        const d = loopPath(60, 740, y, 3, 120 + flex * 18 * (r % 2 ? -1 : 1), 90 + flex * 40);
        return <Pipe key={r} d={d} fill={interpolateColors(Math.abs(flex), [0, 1], [t.green, t.yellow])} ink={t.ink} width={26} dash={total} dashOffset={total * (1 - clamp01(draw * 3 - r))} />;
      })}
      {k > 0.4 &&
        rows.map((y, r) =>
          [0, 1, 2].map((i) => {
            const mid = 60 + (i + 0.5) * (680 / 3);
            return (
              <g key={`${r}-${i}`} stroke={t.green} strokeWidth={5} strokeLinecap="round" opacity={0.7 + flex * 0.3}>
                <line x1={mid - 70 - flex * 20} y1={y - 60} x2={mid - 90 - flex * 20} y2={y - 60} />
                <line x1={mid + 70 + flex * 20} y1={y - 60} x2={mid + 90 + flex * 20} y2={y - 60} />
              </g>
            );
          }),
        )}
      <Label x={400} y={40} text={labels[0]} size={52} color={t.ink} pop={clamp01(p * 6)} />
    </g>
  );
};

const ForceArrows: React.FC<Ctx> = ({ f, k, t, labels }) => {
  const pulse = (Math.sin(f * 0.25) + 1) / 2;
  const squash = 1 - pulse * 0.12 * k;
  const len = 120 + pulse * 50 * k;
  return (
    <g>
      <g transform={`translate(400 350) scale(${squash} ${1 / squash})`}>
        <rect x={-150} y={-60} width={300} height={120} rx={10} fill={t.bg2} stroke={t.ink} strokeWidth={7} />
        {[-90, -30, 30, 90].map((x) => (
          <line key={x} x1={x} y1={-60} x2={x} y2={60} stroke={t.ink} strokeOpacity={0.25} strokeWidth={3} />
        ))}
      </g>
      {[-1, 1].map((s) => (
        <g key={s} stroke={t.red} fill={t.red}>
          <line x1={400 + s * (170 + len)} y1={350} x2={400 + s * 180} y2={350} strokeWidth={22} strokeLinecap="round" />
          <path d={`M ${400 + s * 160} 350 l ${s * 44} -36 l 0 72 Z`} strokeWidth={4} strokeLinejoin="round" />
        </g>
      ))}
      {[0, 1, 2].map((i) => (
        <line key={i} x1={300 + i * 100} y1={200 - pulse * 20} x2={300 + i * 100} y2={260} stroke={t.blue} strokeWidth={6} strokeLinecap="round" opacity={0.6} markerEnd="url(#arrowBlue)" />
      ))}
      <Label x={400} y={90} text={labels[0] || "FORCE"} size={56} color={t.red} />
      <Label x={400} y={560} text={labels[1]} size={42} color={t.ink} />
    </g>
  );
};

const StressMeter: React.FC<Ctx> = ({ f, p, k, t, labels }) => {
  const target = interpolate(p, [0, 0.8], [0.05, k], { extrapolateRight: "clamp" });
  const jitter = target > 0.75 ? Math.sin(f * 1.9) * 0.03 : 0;
  const v = clamp01(target + jitter);
  const ang = -180 + v * 180;
  const cx = 400;
  const cy = 470;
  const r = 280;
  const arc = (a0: number, a1: number, color: string) => {
    const p0 = { x: cx + r * Math.cos((a0 * Math.PI) / 180), y: cy + r * Math.sin((a0 * Math.PI) / 180) };
    const p1 = { x: cx + r * Math.cos((a1 * Math.PI) / 180), y: cy + r * Math.sin((a1 * Math.PI) / 180) };
    return <path d={`M ${p0.x} ${p0.y} A ${r} ${r} 0 0 1 ${p1.x} ${p1.y}`} stroke={color} strokeWidth={50} fill="none" />;
  };
  const danger = v > 0.8 && Math.floor(f / 6) % 2 === 0;
  return (
    <g>
      {arc(-180, -120, t.green)}
      {arc(-120, -60, t.yellow)}
      {arc(-60, 0, t.red)}
      <path d={`M ${cx - r - 25} ${cy} A ${r + 25} ${r + 25} 0 0 1 ${cx + r + 25} ${cy}`} stroke={t.ink} strokeWidth={6} fill="none" />
      <path d={`M ${cx - r + 25} ${cy} A ${r - 25} ${r - 25} 0 0 1 ${cx + r - 25} ${cy}`} stroke={t.ink} strokeWidth={6} fill="none" />
      <g transform={`rotate(${ang} ${cx} ${cy})`}>
        <path d={`M ${cx} ${cy - 14} L ${cx + r - 40} ${cy} L ${cx} ${cy + 14} Z`} fill={t.ink} />
      </g>
      <circle cx={cx} cy={cy} r={26} fill={t.ink} />
      <Label x={400} y={560} text={labels[0] || "STRESS"} size={50} color={t.ink} />
      {danger && <Label x={400} y={110} text={labels[1] || "DANGER"} size={72} color={t.red} font={BOLD} />}
    </g>
  );
};

const Blueprint: React.FC<Ctx> = ({ f, fps, t, labels }) => {
  const draw = clamp01(f / 45);
  const stamp = spring({ frame: f - 40, fps, config: { damping: 8 } });
  const bp = "#1f5fa8";
  return (
    <g>
      <rect x={40} y={60} width={720} height={560} rx={10} fill={bp} stroke={t.ink} strokeWidth={6} />
      {Array.from({ length: 13 }).map((_, i) => (
        <line key={`v${i}`} x1={40 + i * 60} y1={60} x2={40 + i * 60} y2={620} stroke="#fff" strokeOpacity={0.15} strokeWidth={2} />
      ))}
      {Array.from({ length: 10 }).map((_, i) => (
        <line key={`h${i}`} x1={40} y1={60 + i * 60} x2={760} y2={60 + i * 60} stroke="#fff" strokeOpacity={0.15} strokeWidth={2} />
      ))}
      <g stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round">
        <line x1={110} y1={340} x2={110 + 580 * draw} y2={340} />
        <line x1={110} y1={380} x2={110 + 580 * draw} y2={380} />
        <rect x={90} y={320} width={30} height={80} />
        <rect x={680} y={320} width={30} height={80} opacity={draw >= 1 ? 1 : 0} />
      </g>
      <g stroke="#fff" strokeWidth={3} opacity={clamp01(draw * 2 - 1)}>
        <line x1={110} y1={460} x2={690} y2={460} />
        <path d="M 110 460 l 18 -10 m -18 10 l 18 10 M 690 460 l -18 -10 m 18 10 l -18 10" />
      </g>
      <Label x={400} y={500} text={labels[0]} size={40} color="#ffffff" font={MARKER} />
      <Label x={400} y={130} text="PLAN A" size={34} color="#ffffff" />
      {labels[1] ? (
        <g transform={`translate(600 210) rotate(-12) scale(${stamp})`}>
          <rect x={-130} y={-50} width={260} height={100} rx={10} fill="none" stroke={t.red} strokeWidth={8} />
          <Label x={0} y={4} text={labels[1]} size={48} color={t.red} font={BOLD} maxWidth={230} />
        </g>
      ) : null}
    </g>
  );
};

const SplitScreen: React.FC<Ctx> = ({ f, p, k, t, labels }) => {
  const obviousWins = k < 0.5;
  const verdict = clamp01((p - 0.35) * 3);
  const wob = Math.sin(f * 0.1) * 6;
  return (
    <g>
      <rect x={30} y={60} width={355} height={580} rx={16} fill={t.bg2} stroke={t.ink} strokeWidth={6} />
      <rect x={415} y={60} width={355} height={580} rx={16} fill={t.bg2} stroke={t.ink} strokeWidth={6} />
      <Label x={207} y={120} text={labels[0] || "OBVIOUS"} size={46} color={t.ink} maxWidth={320} />
      <Label x={592} y={120} text={labels[1] || "WEIRD"} size={46} color={t.ink} maxWidth={320} />
      <Pipe d={`M 70 ${360 + wob} L 345 ${360 - wob}`} fill={t.soft} ink={t.ink} width={26} />
      <Pipe d={loopPath(445, 740, 400, 2, 90 + wob, 60)} fill={t.soft} ink={t.ink} width={22} />
      {verdict > 0 &&
        (obviousWins ? (
          <>
            <Check x={207} y={530} s={110} color={t.green} draw={verdict} />
            <Label x={592} y={530} text="???" size={70} color={t.red} pop={verdict} />
          </>
        ) : (
          <>
            <Cross x={207} y={530} s={100} color={t.red} draw={verdict} />
            <Check x={592} y={530} s={110} color={t.green} draw={verdict} />
          </>
        ))}
    </g>
  );
};

const Burst: React.FC<Ctx> = ({ f, fps, k, t, labels }) => {
  const s = spring({ frame: f, fps, config: { damping: 7, stiffness: 180 } });
  const spikes = 14;
  const pts = Array.from({ length: spikes * 2 })
    .map((_, i) => {
      const a = (i / (spikes * 2)) * Math.PI * 2 + f * 0.01;
      const r = (i % 2 === 0 ? 250 : 150 + random(`b${i}`) * 40) * s * (0.8 + k * 0.2);
      return `${400 + Math.cos(a) * r},${350 + Math.sin(a) * r}`;
    })
    .join(" ");
  return (
    <g>
      {Array.from({ length: 24 }).map((_, i) => {
        const a = random(`pa${i}`) * Math.PI * 2;
        const sp = 6 + random(`ps${i}`) * 12;
        const d = f * sp * k;
        const x = 400 + Math.cos(a) * d;
        const y = 350 + Math.sin(a) * d + 0.25 * f * f * 0.3;
        return <circle key={i} cx={x} cy={y} r={6 + random(`pr${i}`) * 12} fill={i % 3 === 0 ? t.ink : i % 3 === 1 ? t.red : t.yellow} opacity={clamp01(1 - f / 60)} />;
      })}
      <polygon points={pts} fill={t.yellow} stroke={t.ink} strokeWidth={8} strokeLinejoin="round" />
      <polygon points={pts} fill={t.red} transform={`translate(400 350) scale(0.6) translate(-400 -350)`} />
      <Label x={400} y={355} text={labels[0] || "BOOM!"} size={96} color="#ffffff" font={BOLD} rotate={-6} pop={s} />
    </g>
  );
};

const Thermometer: React.FC<Ctx> = ({ f, p, k, t, labels }) => {
  const rise = clamp01(p * 1.6) * k;
  const Th = ({ x, level, color, label }: { x: number; level: number; color: string; label: string }) => (
    <g>
      <rect x={x - 32} y={110} width={64} height={380} rx={32} fill={t.bg} stroke={t.ink} strokeWidth={7} />
      <rect x={x - 16} y={470 - 340 * level} width={32} height={340 * level + 30} rx={14} fill={color} />
      <circle cx={x} cy={520} r={56} fill={color} stroke={t.ink} strokeWidth={7} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={x + 32} x2={x + 52} y1={160 + i * 70} y2={160 + i * 70} stroke={t.ink} strokeWidth={4} />
      ))}
      <Label x={x} y={630} text={label} size={40} color={color} maxWidth={320} />
    </g>
  );
  return (
    <g>
      <Th x={230} level={0.35 + rise * 0.6} color={t.red} label={labels[0] || "HOT"} />
      <Th x={570} level={0.6 - rise * 0.5} color={t.blue} label={labels[1] || "COLD"} />
      <HeatWaves x={130} y={120} w={200} amount={rise} color={t.red} f={f} />
      <Frost x={470} y={60} w={200} amount={rise} color={t.blue} f={f} />
      <Label x={400} y={330} text="VS" size={64} color={t.ink} font={BOLD} />
    </g>
  );
};

function parseNumber(s: string) {
  const m = s.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

const Counter: React.FC<Ctx> = ({ f, fps, p, t, labels }) => {
  const n = parseNumber(labels[0] || "");
  const prog = interpolate(p, [0, 0.55], [0, 1], { extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
  const pop = spring({ frame: f, fps, config: { damping: 10 } });
  const text = n === null ? labels[0] : Math.round(n * prog).toLocaleString("en-US");
  return (
    <g>
      <circle cx={400} cy={330} r={260} fill="none" stroke={t.ink} strokeWidth={6} strokeDasharray="14 18" transform={`rotate(${f * 0.6} 400 330)`} />
      <circle cx={400} cy={330} r={230} fill={t.bg2} stroke={t.ink} strokeWidth={4} opacity={0.6} />
      <Label x={400} y={320} text={text} size={150} color={t.red} font={BOLD} pop={pop} />
      <Label x={400} y={460} text={labels[1]} size={60} color={t.ink} />
    </g>
  );
};

const Cracks: React.FC<Ctx> = ({ f, p, k, t, labels }) => {
  const grow = clamp01(p * 1.8) * (0.4 + k * 0.6);
  const shake = Math.sin(f * 2.3) * 3 * k;
  return (
    <g transform={`translate(${shake} 0)`}>
      <rect x={90} y={160} width={620} height={380} rx={6} fill={t.bg2} stroke={t.ink} strokeWidth={7} />
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={90} x2={710} y1={160 + (i + 1) * 76} y2={160 + (i + 1) * 76} stroke={t.ink} strokeOpacity={0.15} strokeWidth={3} />
      ))}
      {["a", "b", "c", "d", "e"].map((sd, i) => (
        <Crack key={sd} x={160 + i * 120} y={170 + (i % 2) * 120} grow={grow * 1.4 - i * 0.12} color={t.ink} seed={sd} scale={1.8} />
      ))}
      {Array.from({ length: 10 }).map((_, i) => {
        const fall = Math.max(0, f - 20 - i * 4);
        return fall > 0 && k > 0.5 ? (
          <rect key={i} x={140 + random(`d${i}`) * 520} y={540 + fall * fall * 0.08} width={12} height={10} fill={t.ink} transform={`rotate(${fall * 9} ${150 + i * 50} 540)`} opacity={clamp01(1 - fall / 40)} />
        ) : null;
      })}
      <Label x={400} y={90} text={labels[0] || "STRESS CRACKS"} size={52} color={t.red} />
      <Label x={400} y={610} text={labels[1]} size={40} color={t.ink} />
    </g>
  );
};

const SwayTower: React.FC<Ctx> = ({ f, p, k, t, labels }) => {
  const damp = labels[1] ? interpolate(p, [0, 1], [1, 0.35]) : 1;
  const sway = Math.sin(f * 0.12) * 6 * k * damp;
  const ball = -Math.sin(f * 0.12) * 40 * k;
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M ${20 + ((f * 6 + i * 90) % 260)} ${200 + i * 110} l 60 0`} stroke={t.blue} strokeWidth={6} strokeLinecap="round" opacity={0.6} markerEnd="url(#arrowBlue)" />
      ))}
      <g transform={`rotate(${sway} 420 660)`}>
        <rect x={330} y={60} width={180} height={600} fill={t.bg2} stroke={t.ink} strokeWidth={7} />
        {Array.from({ length: 9 }).map((_, r) =>
          [0, 1, 2].map((c) => <rect key={`${r}-${c}`} x={348 + c * 54} y={90 + r * 62} width={34} height={36} fill={t.bg} stroke={t.ink} strokeWidth={3} />),
        )}
        {labels[1] ? (
          <g>
            <line x1={420} y1={110} x2={420 + ball} y2={230} stroke={t.ink} strokeWidth={4} />
            <circle cx={420 + ball} cy={250} r={34} fill={t.yellow} stroke={t.ink} strokeWidth={6} />
          </g>
        ) : null}
      </g>
      <line x1={200} x2={640} y1={662} y2={662} stroke={t.ink} strokeWidth={8} />
      <Label x={640} y={140} text={labels[0] || "WIND"} size={44} color={t.ink} maxWidth={260} />
      {labels[1] ? <Label x={640} y={250} text={labels[1]} size={38} color={t.yellow} maxWidth={260} /> : null}
    </g>
  );
};

const WheelCone: React.FC<Ctx> = ({ f, k, t, labels }) => {
  const off = Math.sin(f * 0.15) * 40 * k * Math.exp(-f / 120);
  const cone = (x: number, dir: number) => (
    <path d={`M ${x} 280 L ${x + dir * 70} 300 L ${x + dir * 70} 420 L ${x} 440 Z`} fill={t.bg2} stroke={t.ink} strokeWidth={7} strokeLinejoin="round" />
  );
  return (
    <g>
      <rect x={140} y={460} width={90} height={40} fill={t.soft} stroke={t.ink} strokeWidth={5} />
      <rect x={570} y={460} width={90} height={40} fill={t.soft} stroke={t.ink} strokeWidth={5} />
      <g transform={`translate(${off} 0)`}>
        <line x1={190} x2={610} y1={360} y2={360} stroke={t.ink} strokeWidth={14} />
        {cone(190, 1)}
        {cone(610, -1)}
        <circle cx={400} cy={360} r={14} fill={t.red} />
      </g>
      <g stroke={t.green} strokeWidth={6} strokeLinecap="round" opacity={Math.abs(off) > 5 ? 1 : 0.3}>
        <path d={`M ${400 + off + (off > 0 ? -60 : 60)} 220 l ${off > 0 ? -50 : 50} 0`} markerEnd="url(#arrowGreen)" />
      </g>
      <Label x={400} y={130} text={labels[0] || "SELF-CENTERING"} size={48} color={t.ink} />
      <Label x={400} y={580} text={labels[1]} size={40} color={t.ink} />
    </g>
  );
};

const Checklist: React.FC<Ctx> = ({ f, t, labels }) => {
  const items = [labels[0] || "It works", labels[1] || "It lasts"];
  return (
    <g>
      <rect x={90} y={80} width={620} height={540} rx={18} fill={t.bg} stroke={t.ink} strokeWidth={7} />
      {items.map((it, i) => {
        const appear = clamp01((f - 6 - i * 18) / 8);
        const tick = clamp01((f - 14 - i * 18) / 10);
        return (
          <g key={i} opacity={appear} transform={`translate(${(1 - appear) * -40} 0)`}>
            <rect x={140} y={170 + i * 200} width={110} height={110} rx={14} fill="none" stroke={t.ink} strokeWidth={7} />
            <Check x={195} y={225 + i * 200} s={90} color={t.green} draw={tick} />
            <Label x={290} y={225 + i * 200} text={it} size={52} color={t.ink} anchor="start" maxWidth={400} />
          </g>
        );
      })}
    </g>
  );
};

const RENDERERS: Record<DiagramType, React.FC<Ctx> | null> = {
  none: null,
  titleCard: TitleCard,
  pipeCompare: PipeCompare,
  loopedPipe: LoopedPipe,
  forceArrows: ForceArrows,
  stressMeter: StressMeter,
  blueprint: Blueprint,
  splitScreen: SplitScreen,
  burst: Burst,
  thermometer: Thermometer,
  counter: Counter,
  cracks: Cracks,
  swayTower: SwayTower,
  wheelCone: WheelCone,
  checklist: Checklist,
};

/** Arrow-head markers shared by diagrams. Render once inside the scene <svg>. */
export const DiagramDefs: React.FC<{ theme: Theme }> = ({ theme }) => (
  <defs>
    {(
      [
        ["arrowRed", theme.red],
        ["arrowBlue", theme.blue],
        ["arrowGreen", theme.green],
      ] as const
    ).map(([id, c]) => (
      <marker key={id} id={id} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill={c} />
      </marker>
    ))}
  </defs>
);

/** Animated physics prop / overlay drawn in an 800×700 design box. */
export const PhysicsDiagram: React.FC<PhysicsDiagramProps> = ({ type, labels, intensity, frame, fps, durationInFrames, theme }) => {
  const R = RENDERERS[type];
  if (!R) return null;
  const ctx: Ctx = {
    f: frame,
    fps,
    dur: durationInFrames,
    p: clamp01(frame / Math.max(1, durationInFrames)),
    k: clamp01(intensity),
    t: theme,
    labels,
  };
  const enter = spring({ frame, fps, config: { damping: 13, stiffness: 120 } });
  return (
    <g opacity={enter} transform={`translate(${DIAGRAM_W / 2} ${DIAGRAM_H / 2}) scale(${0.85 + enter * 0.15}) translate(${-DIAGRAM_W / 2} ${-DIAGRAM_H / 2})`}>
      <R {...ctx} />
    </g>
  );
};
