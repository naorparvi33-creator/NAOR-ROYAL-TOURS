import { Composition } from "remotion";
import { NaorRoyal3D } from "./NaorRoyal3D";
import { DURATION, FPS } from "./timeline";
import { BUDAPEST_DURATION, Budapest } from "./budapest/Budapest";

export const RemotionRoot = () => {
  return (
    <>
    <Composition
      id="Budapest"
      component={Budapest}
      durationInFrames={BUDAPEST_DURATION}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="NaorRoyal3D"
      component={NaorRoyal3D}
      durationInFrames={DURATION}
      fps={FPS}
      width={1080}
      height={1920}
    />
    </>
  );
};
