import { Composition } from "remotion";
import { NaorRoyal3D } from "./NaorRoyal3D";
import { DURATION, FPS } from "./timeline";

export const RemotionRoot = () => {
  return (
    <Composition
      id="NaorRoyal3D"
      component={NaorRoyal3D}
      durationInFrames={DURATION}
      fps={FPS}
      width={1080}
      height={1920}
    />
  );
};
