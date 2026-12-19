import React from "react";
import { AbsoluteFill, Html5Audio, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import type { CompositionProps } from "../lib/types";
import { getTheme } from "../lib/themes";
import { sceneFrames, sceneOffsets, totalFrames, TRANSITION_FRAMES } from "../lib/timing";
import { SoundLayer } from "./components/SoundLayer";
import { normalizeAudio } from "../lib/normalize";
import { SceneView } from "./Scene";
import { SceneTransition } from "./components/SceneTransition";
import { ensureFonts } from "./fonts";

ensureFonts();

const SceneSlot: React.FC<{ index: number; props: CompositionProps; frames: number }> = ({ index, props, frames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { project } = props;
  const scene = project.scenes[index];
  const theme = getTheme(project.theme);
  return (
    <SceneTransition type={scene.transition} frame={frame} fps={fps} theme={theme} direction={index % 2 === 0 ? 1 : -1} first={index === 0}>
      <SceneView scene={scene} project={project} theme={theme} frame={frame} fps={fps} durationInFrames={frames} captions={project.captions} />
    </SceneTransition>
  );
};

/** The full stick-figure explainer Short. */
export const StickFigureShort: React.FC<CompositionProps> = (props) => {
  // Older saved projects may not carry audio settings yet.
  const project = { ...props.project, audio: normalizeAudio(props.project.audio) };
  const theme = getTheme(project.theme);
  const { starts } = sceneOffsets(project);
  const last = project.scenes.length - 1;

  return (
    <AbsoluteFill style={{ background: theme.bg }}>
      {project.scenes.map((scene, i) => {
        const frames = sceneFrames(scene, project.fps);
        return (
          <Sequence key={scene.id} from={starts[i]} durationInFrames={frames + (i < last ? TRANSITION_FRAMES : 0)} premountFor={15} name={`Beat ${scene.beat} · ${scene.narration.slice(0, 24)}`}>
            <SceneSlot index={i} props={props} frames={frames} />
            {scene.audioUrl ? (
              <Sequence durationInFrames={frames} layout="none">
                <Html5Audio src={scene.audioUrl} />
              </Sequence>
            ) : null}
          </Sequence>
        );
      })}
      {project.scenes.length ? <SoundLayer project={project} totalFrames={totalFrames(project)} /> : null}
      {project.scenes.length === 0 ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", color: theme.ink, fontFamily: "Montserrat, sans-serif", fontSize: 60, fontWeight: 900 }}>
          Add a scene to start
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
