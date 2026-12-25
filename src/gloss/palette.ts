import { Color } from "three/webgpu";

export const PALETTE = {
  aka: 0xd8321c,
  akaDeep: 0x9c1d10,
  akaOil: 0xf0602a,
  shiro: 0xf3e9cf,
  shiroDeep: 0xdcc79a,
  shiroOil: 0xe8bf5e,
  brass: 0xc9973f,
  negi: 0x4f9a3a,
  yolk: 0xf6b51e,
  nori: 0x1c1f1a,
  lacquer: 0x5d1712,
  wall: 0xe9dcc0,
  ai: 0x2f5f9e,
} as const;

export type Paint = readonly [number, number, number];

export function paintOf(hex: number): Paint {
  const color = new Color(hex);
  return [color.r, color.g, color.b];
}

export function mixPaint(a: Paint, b: Paint, share: number): Paint {
  const s = share < 0 ? 0 : share > 1 ? 1 : share;
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
}
