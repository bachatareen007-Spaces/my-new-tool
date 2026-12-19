import React from "react";
import { Html5Audio, interpolate, Sequence, staticFile } from "remotion";
import type { Project } from "../../lib/types";
import { sceneFrames, sceneOffsets } from "../../lib/timing";

export type SfxName = "whoosh" | "pop" | "tick" | "boom" | "snap";

export interface SfxCue {
  at: number; // absolute frame
  name: SfxName;
  volume: number; // 0..1 before the master SFX volume
}

const SFX_FRAMES: Record<SfxName, number> = { whoosh: 15, pop: 6, tick: 3, boom: 50, snap: 12 };
const TENSE = new Set(["stressMeter", "counter", "thermometer"]);

/** Work out every sound effect cue from the storyboard. Pure, so it is easy to test. */
export function sfxCues(project: Project): SfxCue[] {
  const cues: SfxCue[] = [];
  const { starts } = sceneOffsets(project);
  project.scenes.forEach((scene, i) => {
    const start = starts[i];
    const dur = sceneFrames(scene, project.fps);
    // transition sound
    if (i > 0) {
      if (scene.transition === "cut") cues.push({ at: start, name: "pop", volume: 0.5 });
      else cues.push({ at: Math.max(0, start - 2), name: "whoosh", volume: scene.transition === "zoomPunch" ? 0.9 : 0.7 });
    }
    // labels / diagrams appearing
    if (scene.headline) cues.push({ at: start + 3, name: "pop", volume: 0.65 });
    if (scene.diagram !== "none" && scene.diagram !== "burst") cues.push({ at: start + (scene.headline ? 10 : 4), name: "pop", volume: 0.55 });
    // tension ticks: climax beat or gauge / countdown style props
    if (TENSE.has(scene.diagram) || (scene.beat === 4 && scene.diagram !== "burst")) {
      const every = Math.round(project.fps / 2);
      for (let f = 8; f < dur - 4; f += every) {
        cues.push({ at: start + f, name: "tick", volume: 0.35 + 0.45 * (f / dur) * Math.max(0.4, scene.intensity) });
      }
    }
    // failure moments
    if (scene.diagram === "burst") cues.push({ at: start + 1, name: "boom", volume: 1 });
    if (scene.diagram === "cracks") cues.push({ at: start + Math.round(dur * 0.2), name: "snap", volume: 0.9 });
    if (scene.diagram === "pipeCompare" && scene.intensity >= 0.7) cues.push({ at: start + Math.round(dur * 0.45), name: "snap", volume: 0.85 });
  });
  return cues.sort((a, b) => a.at - b.at);
}

/** Procedural SFX + looping music bed, mixed under the voiceover. */
export const SoundLayer: React.FC<{ project: Project; totalFrames: number }> = ({ project, totalFrames }) => {
  const { audio } = project;
  const { starts } = sceneOffsets(project);
  const cues = audio.sfx && audio.sfxVolume > 0 ? sfxCues(project) : [];
  const anyVoice = project.scenes.some((s) => s.audioUrl);

  const musicVolume = (frame: number) => {
    // frame is relative to the music Sequence (which starts at 0)
    const fade = interpolate(frame, [0, 20, totalFrames - 40, totalFrames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    let duck = 1;
    if (anyVoice) {
      let idx = 0;
      for (let i = 0; i < starts.length; i++) if (frame >= starts[i]) idx = i;
      duck = project.scenes[idx]?.audioUrl ? 0.45 : 0.8;
    }
    return audio.musicVolume * 0.6 * fade * duck;
  };

  return (
    <>
      {audio.music && audio.musicVolume > 0 ? (
        <Sequence from={0} durationInFrames={totalFrames} layout="none" name="Music bed">
          <Html5Audio src={staticFile("audio/music-bed.wav")} loop loopVolumeCurveBehavior="extend" volume={musicVolume} />
        </Sequence>
      ) : null}
      {cues.map((c, i) => (
        <Sequence key={`${c.name}-${c.at}-${i}`} from={c.at} durationInFrames={SFX_FRAMES[c.name]} layout="none" name={`SFX ${c.name}`}>
          <Html5Audio src={staticFile(`audio/${c.name}.wav`)} volume={Math.min(1, c.volume * audio.sfxVolume)} />
        </Sequence>
      ))}
    </>
  );
};
