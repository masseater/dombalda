import { Color } from "three/webgpu";

export const PALETTE = {
  aka: 0xcf2a17,
  akaDeep: 0x8e160c,
  akaOil: 0xf07a2e,
  shiro: 0xf1e6cb,
  shiroDeep: 0xdcc89d,
  shiroOil: 0xdd9f2c,
  brass: 0xc9973f,
  negi: 0x4f9a3a,
  yolk: 0xf6b51e,
  nori: 0x1c1f1a,
  ivory: 0xfffaf0,
  scum: 0xb7a67f,
  wood: 0xdcb878,
  gloom: 0x2a211a,
  ai: 0x2f5f9e,
} as const;

export type Paint = readonly [number, number, number];

const paints = new Map<number, Paint>();

export function paintOf(hex: number): Paint {
  const kept = paints.get(hex);
  if (kept) return kept;
  const { r, g, b } = new Color(hex);
  const paint: Paint = [r, g, b];
  paints.set(hex, paint);
  return paint;
}

export function mixPaint(a: Paint, b: Paint, share: number): Paint {
  const s = share < 0 ? 0 : share > 1 ? 1 : share;
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
}

export const CAMPS: readonly [Paint, Paint, Paint] = [
  paintOf(0xd6261a),
  paintOf(0xfbf6e8),
  paintOf(PALETTE.scum),
];
