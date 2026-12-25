import {
  bool,
  clamp,
  dot,
  Fn,
  interleavedGradientNoise,
  length,
  mix,
  positionWorld,
  screenCoordinate,
  smoothstep,
  uniform,
} from "three/tsl";
import { Vector3 } from "three/webgpu";
import type { Node, NodeMaterial } from "three/webgpu";

const eye = uniform(new Vector3());
const subject = uniform(new Vector3(0, -1000, 0));
const wide = uniform(1);

export function openView(from: Vector3, to: Vector3, radius: number): void {
  eye.value.copy(from);
  subject.value.copy(to);
  wide.value = radius;
}

export function veiled(material: NodeMaterial): void {
  material.maskNode = Fn(() => {
    const way = subject.sub(eye).toConst();
    const share = clamp(positionWorld.sub(eye).dot(way).div(dot(way, way)), 0, 1).toConst();
    const off = length(positionWorld.sub(eye.add(way.mul(share)))).div(wide);
    const kept = mix(1, smoothstep(0.62, 1.2, off), smoothstep(0.97, 0.86, share));
    return kept.greaterThan(interleavedGradientNoise(screenCoordinate.xy).mul(0.98).add(0.01));
  })() as unknown as Node;
  material.maskShadowNode = bool(true);
}
