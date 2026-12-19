import React from "react";
import { interpolate, spring } from "remotion";
import type { Accessory, Action, Emotion } from "../../lib/types";
import type { Theme } from "../../lib/themes";

// Figure-local coordinates: feet at y = 0, head top around y = -275.
const HIP_Y = -110;
const NECK_Y = -205;
const SHOULDER_Y = -192;
const HEAD_Y = -240;
const HEAD_R = 32;
const UPPER_ARM = 50;
const FOREARM = 48;
const THIGH = 57;
const SHIN = 56;

type Pt = { x: number; y: number };

/** Two-bone inverse kinematics. Returns the middle joint (elbow / knee). */
function solveIK(root: Pt, target: Pt, l1: number, l2: number, bendSign: number): { joint: Pt; end: Pt } {
  let dx = target.x - root.x;
  let dy = target.y - root.y;
  let d = Math.hypot(dx, dy);
  const maxD = l1 + l2 - 0.5;
  if (d > maxD) {
    dx = (dx / d) * maxD;
    dy = (dy / d) * maxD;
    d = maxD;
  }
  d = Math.max(d, Math.abs(l1 - l2) + 0.5);
  const end = { x: root.x + dx, y: root.y + dy };
  const a = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const base = Math.atan2(dy, dx);
  const c1 = { x: root.x + l1 * Math.cos(base + a), y: root.y + l1 * Math.sin(base + a) };
  const c2 = { x: root.x + l1 * Math.cos(base - a), y: root.y + l1 * Math.sin(base - a) };
  // bendSign > 0: pick the joint further along +x (outward for the right side).
  const joint = (c1.x - c2.x) * bendSign >= 0 ? c1 : c2;
  return { joint, end };
}

export function resolveAction(action: Action, emotion: Emotion): Exclude<Action, "auto"> {
  if (action !== "auto") return action;
  switch (emotion) {
    case "confident":
      return "talking";
    case "angry":
      return "idle";
    case "laughing":
      return "laughing";
    case "thinking":
      return "thinking";
    case "shocked":
      return "shrug";
    case "cheering":
      return "cheering";
  }
}

interface Pose {
  hands: [Pt, Pt]; // [left, right] relative to the shoulder point
  feet: [Pt, Pt]; // relative to the hip
  bodyY: number;
  lean: number; // degrees
  headTilt: number;
}

function computePose(action: Exclude<Action, "auto">, emotion: Emotion, f: number): Pose {
  const breathe = Math.sin(f * 0.09) * 2;
  const idleHand = (s: number): Pt => ({ x: s * 26, y: 88 + breathe });
  const feet: [Pt, Pt] = [
    { x: -24, y: -HIP_Y },
    { x: 24, y: -HIP_Y },
  ];
  let pose: Pose = { hands: [idleHand(-1), idleHand(1)], feet, bodyY: breathe * 0.5, lean: 0, headTilt: 0 };

  switch (action) {
    case "idle": {
      if (emotion === "angry") {
        // fists on hips
        pose.hands = [
          { x: -36, y: 62 },
          { x: 36, y: 62 },
        ];
      }
      break;
    }
    case "talking": {
      pose.hands = [idleHand(-1), { x: 56 + Math.sin(f * 0.23) * 10, y: 46 + Math.sin(f * 0.31) * 14 }];
      pose.headTilt = Math.sin(f * 0.12) * 4;
      break;
    }
    case "walking": {
      const ph = f * 0.38;
      pose.feet = [
        { x: -8 + Math.sin(ph) * 28, y: -HIP_Y - Math.max(0, Math.cos(ph)) * 14 },
        { x: 8 + Math.sin(ph + Math.PI) * 28, y: -HIP_Y - Math.max(0, Math.cos(ph + Math.PI)) * 14 },
      ];
      pose.hands = [
        { x: -18 - Math.sin(ph) * 22, y: 86 },
        { x: 18 - Math.sin(ph + Math.PI) * 22, y: 86 },
      ];
      pose.bodyY = -Math.abs(Math.sin(ph)) * 6;
      pose.lean = 4;
      break;
    }
    case "pointing": {
      const jab = Math.sin(f * 0.25) * 4;
      pose.hands = [idleHand(-1), { x: 96 + jab, y: -14 }];
      pose.lean = 3;
      break;
    }
    case "holdingBlueprint": {
      pose.hands = [
        { x: -34, y: 48 + breathe },
        { x: 34, y: 48 + breathe },
      ];
      break;
    }
    case "facepalm": {
      pose.hands = [
        { x: -36, y: 60 },
        { x: 8, y: HEAD_Y - SHOULDER_Y + 6 },
      ];
      pose.headTilt = 10 + Math.sin(f * 0.15) * 3;
      pose.lean = -2;
      break;
    }
    case "cheering": {
      const jump = Math.abs(Math.sin(f * 0.22));
      pose.hands = [
        { x: -44, y: -78 + Math.sin(f * 0.5) * 10 },
        { x: 44, y: -78 + Math.sin(f * 0.5 + 1.5) * 10 },
      ];
      pose.bodyY = -jump * 26;
      pose.feet = [
        { x: -20, y: -HIP_Y - jump * 12 },
        { x: 20, y: -HIP_Y - jump * 12 },
      ];
      break;
    }
    case "thinking": {
      pose.hands = [
        { x: 18, y: 50 },
        { x: 12, y: HEAD_Y - SHOULDER_Y + 26 },
      ];
      pose.headTilt = -8;
      break;
    }
    case "laughing": {
      const b = Math.abs(Math.sin(f * 0.55));
      pose.hands = [
        { x: -14, y: 68 },
        { x: 14, y: 68 },
      ];
      pose.bodyY = -b * 8;
      pose.lean = -6 + b * 4;
      pose.headTilt = -10;
      break;
    }
    case "shrug": {
      const tremble = emotion === "shocked" ? Math.sin(f * 1.7) * 2.5 : 0;
      const up = emotion === "shocked" ? -28 : 18;
      pose.hands = [
        { x: -58 + tremble, y: up },
        { x: 58 - tremble, y: up },
      ];
      break;
    }
  }
  return pose;
}

interface FaceProps {
  emotion: Emotion;
  talk: number;
  frame: number;
  theme: Theme;
}

const Face: React.FC<FaceProps> = ({ emotion, talk, frame, theme }) => {
  const ink = theme.ink;
  const blink = frame % 100 > 96;
  const ey = HEAD_Y - 6;
  const lx = -11 + 4;
  const rx = 11 + 4;
  const sw = 5;

  const brows: Record<Emotion, [number, number, number, number][]> = {
    confident: [
      [-19, -257, -5, -258],
      [7, -260, 21, -263],
    ],
    angry: [
      [-19, -264, -4, -254],
      [10, -254, 25, -264],
    ],
    laughing: [
      [-19, -262, -5, -265],
      [9, -265, 23, -262],
    ],
    thinking: [
      [-19, -255, -5, -255],
      [8, -263, 22, -268],
    ],
    shocked: [
      [-20, -268, -5, -271],
      [9, -271, 24, -268],
    ],
    cheering: [
      [-19, -263, -5, -266],
      [9, -266, 23, -263],
    ],
  };

  const happyEyes = emotion === "laughing" || emotion === "cheering";
  const eyes = happyEyes ? (
    <>
      <path d={`M ${lx - 6} ${ey + 2} Q ${lx} ${ey - 7} ${lx + 6} ${ey + 2}`} stroke={ink} strokeWidth={4} fill="none" strokeLinecap="round" />
      <path d={`M ${rx - 6} ${ey + 2} Q ${rx} ${ey - 7} ${rx + 6} ${ey + 2}`} stroke={ink} strokeWidth={4} fill="none" strokeLinecap="round" />
    </>
  ) : emotion === "shocked" ? (
    <>
      <circle cx={lx} cy={ey} r={8} fill={theme.bg} stroke={ink} strokeWidth={3} />
      <circle cx={rx} cy={ey} r={8} fill={theme.bg} stroke={ink} strokeWidth={3} />
      <circle cx={lx + 1} cy={ey} r={3} fill={ink} />
      <circle cx={rx + 1} cy={ey} r={3} fill={ink} />
    </>
  ) : blink ? (
    <>
      <line x1={lx - 5} y1={ey} x2={lx + 5} y2={ey} stroke={ink} strokeWidth={3.5} strokeLinecap="round" />
      <line x1={rx - 5} y1={ey} x2={rx + 5} y2={ey} stroke={ink} strokeWidth={3.5} strokeLinecap="round" />
    </>
  ) : (
    <>
      <circle cx={lx + (emotion === "thinking" ? 3 : 0)} cy={ey - (emotion === "thinking" ? 3 : 0)} r={4.5} fill={ink} />
      <circle cx={rx + (emotion === "thinking" ? 3 : 0)} cy={ey - (emotion === "thinking" ? 3 : 0)} r={4.5} fill={ink} />
    </>
  );

  const my = HEAD_Y + 15;
  const open = Math.max(0, Math.min(1, talk));
  let mouth: React.ReactNode;
  if (happyEyes) {
    const h = 12 + open * 6 + (emotion === "laughing" ? Math.abs(Math.sin(frame * 0.55)) * 4 : 0);
    mouth = (
      <g>
        <path d={`M ${-13 + 4} ${my - 3} Q ${4} ${my - 3 + h * 2} ${13 + 4} ${my - 3} Z`} fill={ink} stroke={ink} strokeWidth={3} strokeLinejoin="round" />
        <ellipse cx={4} cy={my - 3 + h * 0.8} rx={5} ry={Math.max(2, h * 0.25)} fill={theme.red} />
      </g>
    );
  } else if (emotion === "shocked") {
    mouth = <ellipse cx={4} cy={my + 2} rx={7 + open * 2} ry={9 + open * 4} fill={ink} />;
  } else if (open > 0.05) {
    const ry = 2 + open * 8;
    mouth = <ellipse cx={4} cy={my} rx={emotion === "angry" ? 10 : 8} ry={ry} fill={ink} />;
  } else if (emotion === "angry") {
    mouth = <path d={`M ${-8} ${my + 4} Q 4 ${my - 5} 16 ${my + 4}`} stroke={ink} strokeWidth={sw - 1} fill="none" strokeLinecap="round" />;
  } else if (emotion === "thinking") {
    mouth = <path d={`M ${-4} ${my} L 13 ${my - 3}`} stroke={ink} strokeWidth={sw - 1} strokeLinecap="round" />;
  } else {
    mouth = <path d={`M ${-8} ${my - 3} Q 4 ${my + 8} 16 ${my - 4}`} stroke={ink} strokeWidth={sw - 1} fill="none" strokeLinecap="round" />;
  }

  return (
    <g>
      {brows[emotion].map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1 + 4} y1={y1} x2={x2 + 4} y2={y2} stroke={ink} strokeWidth={4} strokeLinecap="round" />
      ))}
      {eyes}
      {mouth}
      {emotion === "angry" && <circle cx={-14} cy={HEAD_Y + 10} r={6} fill={theme.red} opacity={0.35} />}
      {emotion === "angry" && <circle cx={24} cy={HEAD_Y + 10} r={6} fill={theme.red} opacity={0.35} />}
    </g>
  );
};

const EmotionFx: React.FC<{ emotion: Emotion; frame: number; theme: Theme; mirror: number }> = ({ emotion, frame, theme, mirror }) => {
  const t = frame;
  if (emotion === "thinking") {
    const bob = Math.sin(t * 0.12) * 5;
    return (
      <g transform={`translate(52, ${HEAD_Y - 62 + bob})`}>
        <circle cx={-28} cy={44} r={5} fill="none" stroke={theme.ink} strokeWidth={3} />
        <circle cx={-14} cy={30} r={8} fill="none" stroke={theme.ink} strokeWidth={3} />
        <ellipse cx={14} cy={0} rx={30} ry={24} fill={theme.bg} stroke={theme.ink} strokeWidth={4} />
        <text transform={`translate(14 13) scale(${mirror} 1)`} textAnchor="middle" fontSize={36} fontWeight={900} fill={theme.blue} fontFamily="Montserrat, sans-serif">
          ?
        </text>
      </g>
    );
  }
  if (emotion === "shocked") {
    const pop = Math.min(1, t / 6);
    return (
      <g>
        <text fontSize={60 * pop} fontWeight={900} fill={theme.red} fontFamily="Montserrat, sans-serif" transform={`translate(50 ${HEAD_Y - 30}) scale(${mirror} 1) rotate(12)`}>
          !
        </text>
        <path
          d={`M -40 ${HEAD_Y - 18 + (t % 40) * 0.6} q -7 12 0 16 q 7 -4 0 -16 Z`}
          fill={theme.blue}
          opacity={interpolate(t % 40, [0, 30, 40], [1, 1, 0])}
        />
      </g>
    );
  }
  if (emotion === "angry") {
    const o = 0.6 + Math.sin(t * 0.4) * 0.4;
    return (
      <g stroke={theme.red} strokeWidth={4} strokeLinecap="round" fill="none" opacity={o}>
        <path d={`M -38 ${HEAD_Y - 38} l -8 -10 l 6 -2 l -8 -10`} />
        <path d={`M 46 ${HEAD_Y - 38} l 8 -10 l -6 -2 l 8 -10`} />
        <path d={`M 4 ${HEAD_Y - 50} l 0 -12 l 5 -2 l -5 -12`} />
      </g>
    );
  }
  if (emotion === "laughing") {
    const y = HEAD_Y - 50 - ((t * 1.5) % 40);
    return (
      <g fontFamily="Permanent Marker, Montserrat, sans-serif" fontSize={30} fill={theme.ink} opacity={interpolate((t * 1.5) % 40, [0, 30, 40], [1, 1, 0])}>
        <text transform={`translate(40 ${y}) scale(${mirror} 1) rotate(14)`}>
          HA
        </text>
        <text transform={`translate(-80 ${y + 16}) scale(${mirror} 1) rotate(-14)`}>
          HA
        </text>
      </g>
    );
  }
  if (emotion === "cheering") {
    return (
      <g>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2 + t * 0.05;
          const r = 70 + Math.sin(t * 0.3 + i) * 8;
          return (
            <path
              key={i}
              d={`M ${Math.cos(a) * r} ${HEAD_Y - 20 + Math.sin(a) * r * 0.6} l 6 -14 l 6 14 l -14 -8 l 16 0 Z`}
              fill={theme.yellow}
              stroke={theme.ink}
              strokeWidth={1.5}
            />
          );
        })}
      </g>
    );
  }
  return null;
};

export interface StickFigureProps {
  emotion: Emotion;
  action: Action;
  accessory: Accessory;
  color: string;
  theme: Theme;
  /** Local frame (scene-relative). */
  frame: number;
  fps: number;
  /** 0..1 mouth openness driven by narration word timing. */
  talk: number;
  name?: string;
  showName?: boolean;
  /** Delay (frames) of the pop-in entrance. */
  enterDelay?: number;
  /** -1 when the parent mirrors the figure (facing left), so text stays readable. */
  mirror?: number;
}

/**
 * Expressive procedural stick figure. Draws in figure-local units (≈ 290 tall,
 * feet at origin) — the parent positions and scales it with a transform.
 */
export const StickFigure: React.FC<StickFigureProps> = ({
  emotion,
  action,
  accessory,
  color,
  theme,
  frame,
  fps,
  talk,
  name,
  showName,
  enterDelay = 0,
  mirror = 1,
}) => {
  const act = resolveAction(action, emotion);
  const pose = computePose(act, emotion, frame);
  const ink = theme.ink;
  const enter = spring({ frame: frame - enterDelay, fps, config: { damping: 11, stiffness: 160, mass: 0.7 } });
  const shake = emotion === "angry" ? Math.sin(frame * 2.1) * 1.6 : 0;

  const hip = { x: 0, y: HIP_Y };
  const shoulder = { x: 0, y: SHOULDER_Y };
  const legs = pose.feet.map((foot, i) => {
    const s = i === 0 ? -1 : 1;
    return solveIK(hip, { x: hip.x + foot.x, y: hip.y + foot.y - pose.bodyY }, THIGH, SHIN, s);
  });
  const arms = pose.hands.map((hand, i) => {
    const s = i === 0 ? -1 : 1;
    return solveIK(shoulder, { x: shoulder.x + hand.x, y: shoulder.y + hand.y }, UPPER_ARM, FOREARM, s);
  });

  const limb = (a: Pt, b: Pt, c: Pt, key: string) => (
    <path key={key} d={`M ${a.x} ${a.y} L ${b.x} ${b.y} L ${c.x} ${c.y}`} stroke={ink} strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  );

  const leftHand = arms[0].end;
  const rightHand = arms[1].end;

  return (
    <g transform={`translate(0 ${-(1 - enter) * 40}) scale(${0.4 + enter * 0.6})`} opacity={Math.min(1, enter * 1.5)}>
      {/* ground shadow */}
      <ellipse cx={0} cy={4} rx={52} ry={9} fill={ink} opacity={0.12} />
      {/* legs stay planted; the upper body moves with bodyY */}
      {legs.map((l, i) => limb({ x: hip.x, y: hip.y + pose.bodyY }, { x: l.joint.x, y: l.joint.y + pose.bodyY }, { x: l.end.x, y: l.end.y + pose.bodyY }, `leg${i}`))}
      <g transform={`translate(${shake} ${pose.bodyY}) rotate(${pose.lean} 0 ${HIP_Y})`}>
        {act === "holdingBlueprint" && (
          <g>
            <rect x={-62} y={SHOULDER_Y + 18} width={124} height={86} rx={4} fill="#1f5fa8" stroke={ink} strokeWidth={4} />
            {[0, 1, 2, 3].map((i) => (
              <line key={`h${i}`} x1={-56} x2={56} y1={SHOULDER_Y + 32 + i * 18} y2={SHOULDER_Y + 32 + i * 18} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.5} />
            ))}
            <path
              d={`M -48 ${SHOULDER_Y + 80} h 20 v -28 h 16 v 28 h 16 v -28 h 16 v 28 h 26`}
              stroke="#ffffff"
              strokeWidth={3}
              fill="none"
              strokeDasharray={240}
              strokeDashoffset={240 - Math.min(240, frame * 6)}
            />
          </g>
        )}
        {/* torso */}
        <line x1={0} y1={NECK_Y} x2={0} y2={HIP_Y} stroke={ink} strokeWidth={8} strokeLinecap="round" />
        {accessory === "tie" && (
          <path d={`M -6 ${NECK_Y + 4} L 6 ${NECK_Y + 4} L 4 ${NECK_Y + 12} L 9 ${NECK_Y + 52} L 0 ${NECK_Y + 62} L -9 ${NECK_Y + 52} L -4 ${NECK_Y + 12} Z`} fill={color} stroke={ink} strokeWidth={2.5} />
        )}
        {/* arms */}
        {arms.map((a, i) => limb(shoulder, a.joint, a.end, `arm${i}`))}
        <circle cx={leftHand.x} cy={leftHand.y} r={6} fill={ink} />
        <circle cx={rightHand.x} cy={rightHand.y} r={6} fill={ink} />
        {accessory === "clipboard" && act !== "holdingBlueprint" && (
          <g transform={`translate(${leftHand.x - 20} ${leftHand.y - 44}) rotate(-8)`}>
            <rect x={0} y={0} width={42} height={56} rx={4} fill="#c08a4a" stroke={ink} strokeWidth={3} />
            <rect x={6} y={8} width={30} height={42} fill="#ffffff" stroke={ink} strokeWidth={1.5} />
            <rect x={13} y={-4} width={16} height={8} rx={2} fill={ink} />
            {[0, 1, 2].map((i) => (
              <line key={i} x1={10} x2={32} y1={18 + i * 10} y2={18 + i * 10} stroke={ink} strokeWidth={1.5} />
            ))}
          </g>
        )}
        {/* head */}
        <g transform={`rotate(${pose.headTilt} 0 ${NECK_Y})`}>
          <line x1={0} y1={NECK_Y} x2={0} y2={HEAD_Y + HEAD_R - 2} stroke={ink} strokeWidth={8} strokeLinecap="round" />
          <circle cx={0} cy={HEAD_Y} r={HEAD_R} fill={theme.bg} stroke={ink} strokeWidth={7} />
          <Face emotion={emotion} talk={talk} frame={frame} theme={theme} />
          {accessory === "hardhat" && (
            <g>
              <path d={`M -34 ${HEAD_Y - 12} A 34 32 0 0 1 34 ${HEAD_Y - 12} Z`} fill={color} stroke={ink} strokeWidth={5} strokeLinejoin="round" />
              <line x1={-44} y1={HEAD_Y - 12} x2={46} y2={HEAD_Y - 12} stroke={ink} strokeWidth={7} strokeLinecap="round" />
              <line x1={0} y1={HEAD_Y - 44} x2={0} y2={HEAD_Y - 14} stroke={ink} strokeWidth={3} />
            </g>
          )}
          <EmotionFx emotion={emotion} frame={frame} theme={theme} mirror={mirror} />
        </g>
      </g>
      {showName && name ? (
        <text x={0} y={42} textAnchor="middle" fontSize={26} fontFamily="Permanent Marker, Montserrat, sans-serif" fill={ink} opacity={0.8}>
          {name}
        </text>
      ) : null}
    </g>
  );
};
