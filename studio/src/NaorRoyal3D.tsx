import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { useAssets } from "./assets";
import { Overlay } from "./Overlay";
import { World } from "./World";

export const NaorRoyal3D = () => {
  const { width, height } = useVideoConfig();
  const assets = useAssets();
  return (
    <AbsoluteFill style={{ background: "#0d0a08" }}>
      {assets && (
        <ThreeCanvas width={width} height={height} dpr={1} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 50, near: 0.05, far: 400, position: [0, 0.5, 8] }}>
          <World assets={assets} />
        </ThreeCanvas>
      )}
      <Overlay />
    </AbsoluteFill>
  );
};
