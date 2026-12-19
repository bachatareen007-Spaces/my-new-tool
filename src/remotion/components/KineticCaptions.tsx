import React from "react";
import { spring } from "remotion";
import type { Theme } from "../../lib/themes";
import { captionChunks, type WordTiming } from "../../lib/timing";

/** Thick black outline built from text-shadows (keeps the white fill crisp). */
function outline(size: number) {
  const r = Math.max(2, Math.round(size * 0.07));
  const parts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    parts.push(`${(Math.cos(a) * r).toFixed(1)}px ${(Math.sin(a) * r).toFixed(1)}px 0 #000`);
  }
  parts.push(`0 ${Math.round(size * 0.1)}px 0 rgba(0,0,0,0.9)`);
  return parts.join(", ");
}

export interface KineticCaptionsProps {
  timings: WordTiming[];
  frame: number;
  fps: number;
  theme: Theme;
  fontSize: number;
  maxWidth: number;
}

/**
 * Bold, high-contrast Shorts captions: 2–4 words at a time with the active
 * word sitting on a highlight pill.
 */
export const KineticCaptions: React.FC<KineticCaptionsProps> = ({ timings, frame, fps, theme, fontSize, maxWidth }) => {
  const chunks = captionChunks(timings, 3);
  if (!chunks.length) return null;
  let idx = chunks.findIndex((c) => frame >= c[0].start && frame < c[c.length - 1].end);
  if (idx === -1) {
    if (frame < chunks[0][0].start) return null;
    // hold the last chunk briefly after the narration ends
    const last = chunks[chunks.length - 1];
    if (frame > last[last.length - 1].end + fps * 0.6) return null;
    idx = frame >= last[0].start ? chunks.length - 1 : chunks.findIndex((c) => c[0].start > frame) - 1;
    if (idx < 0) return null;
  }
  const chunk = chunks[idx];
  const pop = spring({ frame: frame - chunk[0].start, fps, config: { damping: 12, stiffness: 260, mass: 0.6 } });

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: fontSize * 0.18,
        maxWidth,
        transform: `scale(${0.7 + pop * 0.3}) translateY(${(1 - pop) * 20}px)`,
        fontFamily: "Montserrat, 'Arial Black', Impact, sans-serif",
        fontWeight: 900,
        fontSize,
        lineHeight: 1.05,
        textTransform: "uppercase",
        letterSpacing: "-0.01em",
      }}
    >
      {chunk.map((w, i) => {
        const active = frame >= w.start && frame < w.end + 1;
        const wordPop = active ? spring({ frame: frame - w.start, fps, config: { damping: 10, stiffness: 300 } }) : 0;
        return (
          <span
            key={`${idx}-${i}`}
            style={{
              position: "relative",
              padding: `${fontSize * 0.04}px ${fontSize * 0.16}px`,
              borderRadius: fontSize * 0.2,
              background: active ? theme.highlight : "transparent",
              color: active ? theme.highlightText : theme.captionText,
              textShadow: active ? "none" : outline(fontSize),
              transform: `scale(${1 + wordPop * 0.08}) rotate(${active ? -2 : 0}deg)`,
              boxShadow: active ? `0 ${fontSize * 0.08}px 0 rgba(0,0,0,0.35)` : "none",
              display: "inline-block",
            }}
          >
            {w.word.replace(/^["“]|["”]$/g, "")}
          </span>
        );
      })}
    </div>
  );
};
