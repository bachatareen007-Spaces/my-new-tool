import React from "react";
import { Composition } from "remotion";
import { StickFigureShort } from "./StickFigureShort";
import { demoProject } from "../lib/demo";
import { dimensionsFor, totalFrames } from "../lib/timing";
import type { CompositionProps } from "../lib/types";

export const COMPOSITION_ID = "StickFigureShort";

export const RemotionRoot: React.FC = () => {
  const defaultProps: CompositionProps = { project: demoProject() };
  return (
    <Composition
      id={COMPOSITION_ID}
      component={StickFigureShort}
      durationInFrames={totalFrames(defaultProps.project)}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => {
        const { width, height } = dimensionsFor(props.project.format);
        return { durationInFrames: totalFrames(props.project), fps: props.project.fps, width, height };
      }}
    />
  );
};
