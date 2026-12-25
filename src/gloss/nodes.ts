import { float, smoothstep } from "three/tsl";
import type { Node } from "three/webgpu";

export type F1 = Node<"float">;
export type F2 = Node<"vec2">;
export type F3 = Node<"vec3">;
export type F4 = Node<"vec4">;

export const f1 = (node: unknown): F1 => node as F1;
export const f2 = (node: unknown): F2 => node as F2;
export const f3 = (node: unknown): F3 => node as F3;
export const f4 = (node: unknown): F4 => node as F4;

export function fading(low: F1 | number, high: F1 | number, value: F1): F1 {
  return f1(float(1).sub(smoothstep(low, high, value)));
}
