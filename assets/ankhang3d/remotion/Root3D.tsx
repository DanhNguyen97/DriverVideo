import React from "react";
import { Composition } from "remotion";
import { AnKhang3D, AnKhang3DSheet, ak3dSchema, DEMO } from "./AnKhang3D";

// Props come from the harness (props.json): plate, voices and on-screen items per scene.
export const Root3D: React.FC = () => (
  <>
  <Composition
    id="AnKhang3D"
    component={AnKhang3D}
    schema={ak3dSchema}
    fps={30}
    width={1080}
    height={1920}
    durationInFrames={DEMO.total}
    defaultProps={DEMO}
    calculateMetadata={({ props }) => ({ durationInFrames: props.total })}
  />
  <Composition
    id="AnKhang3DSheet"
    component={AnKhang3DSheet}
    schema={ak3dSchema}
    fps={30}
    width={1080}
    height={1920}
    durationInFrames={1}
    defaultProps={{ ...DEMO, at: [60], stills: [] }}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.max(1, (props.at ?? []).length) })}
  />
  </>
);
