import React from "react";
import { AbsoluteFill, interpolate, spring, Easing } from "remotion";
import type { TransitionType } from "../../lib/types";
import type { Theme } from "../../lib/themes";
import { TRANSITION_FRAMES } from "../../lib/timing";

export interface SceneTransitionProps {
  type: TransitionType;
  frame: number;
  fps: number;
  theme: Theme;
  /** Alternate direction so consecutive whips don't all go the same way. */
  direction: 1 | -1;
  /** The first scene of the video gets a softer entrance. */
  first?: boolean;
  children: React.ReactNode;
}

/** Entrance transition wrapper. Scenes overlap by TRANSITION_FRAMES, so the
 *  previous scene stays visible underneath while this one flies in. */
export const SceneTransition: React.FC<SceneTransitionProps> = ({ type, frame, fps, theme, direction, first, children }) => {
  const T = TRANSITION_FRAMES;
  const p = interpolate(frame, [0, T], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });

  if (first) {
    const s = spring({ frame, fps, config: { damping: 14 } });
    return <AbsoluteFill style={{ transform: `scale(${1.15 - 0.15 * s})` }}>{children}</AbsoluteFill>;
  }

  if (type === "whipPan") {
    const x = (1 - p) * 110 * direction;
    const blur = (1 - p) * 26;
    return (
      <AbsoluteFill style={{ transform: `translateX(${x}%) skewX(${(1 - p) * -8 * direction}deg)`, filter: blur > 0.5 ? `blur(${blur}px)` : undefined }}>
        {children}
        {p < 1 && (
          <AbsoluteFill style={{ pointerEvents: "none" }}>
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: `${8 + i * 13}%`,
                  left: direction > 0 ? 0 : undefined,
                  right: direction < 0 ? 0 : undefined,
                  height: 6,
                  width: `${(1 - p) * 70}%`,
                  background: theme.ink,
                  opacity: 0.25,
                  borderRadius: 3,
                }}
              />
            ))}
          </AbsoluteFill>
        )}
      </AbsoluteFill>
    );
  }

  if (type === "paperSlide") {
    const y = (1 - p) * 100;
    return (
      <AbsoluteFill
        style={{
          transform: `translateY(${y}%) rotate(${(1 - p) * -4 * direction}deg)`,
          boxShadow: p < 1 ? `0 -30px 60px rgba(0,0,0,${0.35 * (1 - p)})` : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  if (type === "zoomPunch") {
    const s = spring({ frame, fps, config: { damping: 11, stiffness: 220, mass: 0.6 } });
    const flash = interpolate(frame, [0, 2, 7], [0.85, 0.6, 0], { extrapolateRight: "clamp" });
    return (
      <AbsoluteFill style={{ transform: `scale(${1.6 - 0.6 * s})`, opacity: Math.min(1, frame / 2 + 0.3) }}>
        {children}
        <AbsoluteFill style={{ background: "#ffffff", opacity: flash, pointerEvents: "none" }} />
      </AbsoluteFill>
    );
  }

  // cut: tiny punch so even hard cuts feel energetic
  const s = interpolate(frame, [0, 4], [1.06, 1], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ transform: `scale(${s})` }}>{children}</AbsoluteFill>;
};
