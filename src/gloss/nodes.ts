import { select } from "three/tsl";
import type { Node } from "three/webgpu";

export type F1 = Node<"float">;
export type F2 = Node<"vec2">;
export type F3 = Node<"vec3">;
export type F4 = Node<"vec4">;

export const f1 = (node: unknown): F1 => node as F1;
export const f2 = (node: unknown): F2 => node as F2;
export const f3 = (node: unknown): F3 => node as F3;
export const f4 = (node: unknown): F4 => node as F4;

export function either(test: unknown, yes: unknown, no: unknown): F1 {
  return select(test as Node<"bool">, yes as F1, no as F1) as unknown as F1;
}
