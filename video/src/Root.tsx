import { Composition } from "remotion";
import { Promo, PROMO_FRAMES } from "./Promo";

// 1080×1350（縦長 4:5）は X・Instagram のフィードでそのまま大きく出るサイズ
export const Root = () => (
  <Composition id="Promo" component={Promo} durationInFrames={PROMO_FRAMES} fps={30} width={1080} height={1350} />
);
