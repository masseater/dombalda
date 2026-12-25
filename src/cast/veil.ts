import { bool, interleavedGradientNoise, screenCoordinate } from "three/tsl";
import type { Node, NodeMaterial } from "three/webgpu";
import type { F1 } from "#/render/index.ts";

export function veiled(material: NodeMaterial, gone: F1): void {
  const grain = interleavedGradientNoise(screenCoordinate.xy).mul(0.98).add(0.01);
  material.maskNode = gone.lessThan(grain) as unknown as Node;
  material.maskShadowNode = bool(true);
}
