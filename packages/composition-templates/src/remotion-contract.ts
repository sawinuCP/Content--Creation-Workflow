import type { ProductionManifest } from "@content-workflow/domain-schemas";
import { REMOTION_CONTRACT_VERSION } from "./layout.js";

/** Props a Remotion 4.0.548 Short composition would receive. The LLM never supplies these. */
export type ShortCompositionProps = {
  remotionContractVersion: typeof REMOTION_CONTRACT_VERSION;
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  scenes: ProductionManifest["scenes"];
  captionsStyle: string;
  overlaySafe: true;
};

export function propsFromManifest(
  manifest: ProductionManifest,
  size: { width: number; height: number; fps: number },
): ShortCompositionProps {
  return {
    remotionContractVersion: REMOTION_CONTRACT_VERSION,
    width: size.width,
    height: size.height,
    fps: size.fps,
    durationMs: manifest.output.durationMs,
    scenes: manifest.scenes,
    captionsStyle: manifest.captions.style,
    overlaySafe: true,
  };
}
