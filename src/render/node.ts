import { pow, select } from "three/tsl";
import type { Node } from "three/webgpu";

export type F1 = Node<"float">;
export type F2 = Node<"vec2">;
export type F3 = Node<"vec3">;
export type F4 = Node<"vec4">;

export const either = (c: unknown, a: unknown, b: unknown): F1 =>
  select(c as Node<"bool">, a as F1, b as F1) as unknown as F1;
export const either2 = (c: unknown, a: unknown, b: unknown): F2 =>
  select(c as Node<"bool">, a as F2, b as F2) as unknown as F2;
export const either3 = (c: unknown, a: unknown, b: unknown): F3 =>
  select(c as Node<"bool">, a as F3, b as F3) as unknown as F3;
export const power = (a: unknown, n: number): F1 => pow(a as F1, n) as unknown as F1;
export const f1 = (n: unknown): F1 => n as F1;
export const f2 = (n: unknown): F2 => n as F2;
export const f3 = (n: unknown): F3 => n as F3;
export const f4 = (n: unknown): F4 => n as F4;
