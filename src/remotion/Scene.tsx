import React from "react";
import { AbsoluteFill, Img, interpolate, random, spring } from "remotion";
import type { Character, Project, Scene } from "../lib/types";
import type { Theme } from "../lib/themes";
import { dimensionsFor, wordTimings } from "../lib/timing";
import { StickFigure, resolveAction } from "./components/StickFigure";
import { DIAGRAM_H, DIAGRAM_W, DiagramDefs, PhysicsDiagram } from "./components/PhysicsDiagram";
import { KineticCaptions } from "./components/KineticCaptions";

interface Layout {
  W: number;
  H: number;
  diagram: { x: number; y: number; w: number; h: number } | null;
  charBaseline: number;
  charScale: number;
  charXRange: [number, number];
  captionTop: number;
  captionSize: number;
  headlineTop: number;
  headlineSize: number;
}

function layoutFor(format: Project["format"], hasDiagram: boolean, charCount: number): Layout {
  const { width: W, height: H } = dimensionsFor(format);
  const crowd = charCount >= 3 ? 0.85 : 1;
  if (format === "landscape") {
    return {
      W,
      H,
      diagram: hasDiagram ? { x: 860, y: 150, w: 980, h: 760 } : null,
      charBaseline: 900,
      charScale: (hasDiagram ? 1.45 : 1.75) * crowd,
      charXRange: hasDiagram ? [60, 820] : [160, W - 160],
      captionTop: 925,
      captionSize: 64,
      headlineTop: 40,
      headlineSize: 78,
    };
  }
  return {
    W,
    H,
    diagram: hasDiagram ? { x: 70, y: 300, w: 940, h: 820 } : null,
    charBaseline: hasDiagram ? 1790 : 1560,
    charScale: (hasDiagram ? 1.5 : 2.2) * crowd,
    charXRange: [110, W - 110],
    captionTop: hasDiagram ? 1150 : 1640,
    captionSize: 84,
    headlineTop: 110,
    headlineSize: 96,
  };
}

function cameraTransform(scene: Scene, frame: number, dur: number, fps: number) {
  const p = Math.min(1, frame / Math.max(1, dur));
  let scale = scene.zoom || 1;
  let tx = 0;
  let ty = 0;
  switch (scene.camera) {
    case "slowZoomIn":
      scale *= 1 + 0.09 * p;
      break;
    case "slowZoomOut":
      scale *= 1.1 - 0.09 * p;
      break;
    case "panLeft":
      scale *= 1.08;
      tx = interpolate(p, [0, 1], [3, -3]);
      break;
    case "panRight":
      scale *= 1.08;
      tx = interpolate(p, [0, 1], [-3, 3]);
      break;
    case "panUp":
      scale *= 1.08;
      ty = interpolate(p, [0, 1], [3, -3]);
      break;
    case "shake": {
      scale *= 1.05;
      const a = scene.intensity * 0.9 + 0.2;
      tx = (random(`sx${Math.floor(frame / 2)}`) - 0.5) * a;
      ty = (random(`sy${Math.floor(frame / 2)}`) - 0.5) * a;
      break;
    }
    case "punchIn": {
      const s = spring({ frame, fps, config: { damping: 12, stiffness: 200 } });
      scale *= 1.18 - 0.12 * s;
      break;
    }
    case "static":
      break;
  }
  // Staircase micro punch-ins every ~3.5 s so long scenes never feel static.
  if (scene.camera !== "static") {
    const every = Math.round(fps * 3.5);
    const step = Math.floor(frame / every);
    if (step >= 1) {
      const s = spring({ frame: frame - step * every, fps, config: { damping: 14, stiffness: 220 } });
      scale *= 1 + 0.035 * (step - 1 + s);
    }
  }
  return `translate(${tx}%, ${ty}%) scale(${scale})`;
}

const Paper: React.FC<{ theme: Theme; W: number; H: number; id: string; backgroundUrl?: string }> = ({ theme, W, H, id, backgroundUrl }) => (
  <AbsoluteFill style={{ background: theme.bg }}>
    {backgroundUrl ? <Img src={backgroundUrl} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.22, mixBlendMode: "multiply" }} /> : null}
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
      <defs>
        <pattern id={`grid-${id}`} width={theme.name === "blueprint" ? 60 : 48} height={theme.name === "blueprint" ? 60 : 48} patternUnits="userSpaceOnUse">
          {theme.name === "whiteboard" ? (
            <circle cx={2} cy={2} r={2} fill={theme.grid} />
          ) : (
            <path d={`M 60 0 L 0 0 0 60`} fill="none" stroke={theme.grid} strokeWidth={theme.name === "blueprint" ? 2 : 1} />
          )}
        </pattern>
        <filter id={`grain-${id}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope={theme.name === "kraft" ? 0.22 : 0.08} />
          </feComponentTransfer>
        </filter>
        <radialGradient id={`vig-${id}`} cx="50%" cy="45%" r="75%">
          <stop offset="60%" stopColor="#000" stopOpacity={0} />
          <stop offset="100%" stopColor="#000" stopOpacity={theme.name === "whiteboard" ? 0.1 : 0.3} />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#grid-${id})`} />
      <rect width={W} height={H} filter={`url(#grain-${id})`} />
      <rect width={W} height={H} fill={`url(#vig-${id})`} />
    </svg>
  </AbsoluteFill>
);

function talkAmount(timings: ReturnType<typeof wordTimings>, frame: number) {
  const w = timings.find((t) => frame >= t.start && frame < t.end);
  if (!w) return 0;
  return 0.25 + 0.75 * Math.abs(Math.sin((frame - w.start) * 0.85 + w.word.length));
}

export interface SceneViewProps {
  scene: Scene;
  project: Project;
  theme: Theme;
  frame: number;
  fps: number;
  durationInFrames: number;
  captions: boolean;
}

export const SceneView: React.FC<SceneViewProps> = ({ scene, project, theme, frame, fps, durationInFrames, captions }) => {
  const hasDiagram = scene.diagram !== "none";
  const L = layoutFor(project.format, hasDiagram, scene.characters.length);
  const timings = wordTimings(scene.narration, durationInFrames);
  const talk = talkAmount(timings, frame);
  const wobbleSeed = Math.floor(frame / 4) % 8;
  const headlinePop = spring({ frame: frame - 3, fps, config: { damping: 10, stiffness: 170 } });
  const swipe = interpolate(frame, [4, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const placeX = (c: Character, i: number) => {
    const [a, b] = L.charXRange;
    let x = c.x;
    if (resolveAction(c.action, c.emotion) === "walking") {
      const dir = c.facing === "right" ? 1 : -1;
      x = c.x - dir * 0.18 * (1 - Math.min(1, frame / (durationInFrames * 0.8)));
    }
    return a + (b - a) * Math.max(0, Math.min(1, x)) + i * 0;
  };

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Paper theme={theme} W={L.W} H={L.H} id={scene.id} backgroundUrl={scene.backgroundUrl} />
      <AbsoluteFill style={{ transform: cameraTransform(scene, frame, durationInFrames, fps), transformOrigin: "50% 55%" }}>
        <svg width={L.W} height={L.H} viewBox={`0 0 ${L.W} ${L.H}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <defs>
            <filter id={`wobble-${scene.id}`} x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed={wobbleSeed} result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
          <DiagramDefs theme={theme} />
          <g filter={`url(#wobble-${scene.id})`}>
            {L.diagram ? (
              <svg x={L.diagram.x} y={L.diagram.y} width={L.diagram.w} height={L.diagram.h} viewBox={`0 0 ${DIAGRAM_W} ${DIAGRAM_H}`} overflow="visible">
                <PhysicsDiagram
                  type={scene.diagram}
                  labels={scene.diagramLabels}
                  intensity={scene.intensity}
                  frame={frame}
                  fps={fps}
                  durationInFrames={durationInFrames}
                  theme={theme}
                />
              </svg>
            ) : null}
            {scene.characters.map((c, i) => {
              const mirror = c.facing === "left" ? -1 : 1;
              return (
                <g key={c.id} transform={`translate(${placeX(c, i)} ${L.charBaseline}) scale(${L.charScale * mirror} ${L.charScale})`}>
                  <StickFigure
                    emotion={c.emotion}
                    action={c.action}
                    accessory={c.accessory}
                    color={c.color}
                    theme={theme}
                    frame={frame}
                    fps={fps}
                    talk={c.speaking ? talk : 0}
                    enterDelay={2 + i * 4}
                    mirror={mirror}
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </AbsoluteFill>

      {scene.headline ? (
        <div
          style={{
            position: "absolute",
            top: L.headlineTop,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            transform: `scale(${headlinePop}) rotate(-2deg)`,
          }}
        >
          <div style={{ position: "relative", padding: "0 28px" }}>
            <div
              style={{
                position: "absolute",
                left: 0,
                top: "38%",
                height: "52%",
                width: `${swipe * 100}%`,
                background: theme.highlight,
                opacity: theme.name === "blueprint" ? 0.35 : 0.8,
                borderRadius: 10,
                transform: "skewX(-8deg)",
              }}
            />
            <div
              style={{
                position: "relative",
                fontFamily: "'Permanent Marker', Montserrat, sans-serif",
                fontSize: Math.min(L.headlineSize, (L.W * 0.86) / Math.max(1, scene.headline.length * 0.62)),
                color: theme.ink,
                lineHeight: 1.05,
                textAlign: "center",
                whiteSpace: "nowrap",
              }}
            >
              {scene.headline}
            </div>
          </div>
        </div>
      ) : null}

      {captions ? (
        <div style={{ position: "absolute", top: L.captionTop, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
          <KineticCaptions timings={timings} frame={frame} fps={fps} theme={theme} fontSize={L.captionSize} maxWidth={L.W * 0.88} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
