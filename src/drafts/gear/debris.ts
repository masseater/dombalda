import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";

export const roll = (k: Kit, low: number, high: number): number => low + (high - low) * k.dice();
export const pick = <T>(k: Kit, items: readonly T[]): T =>
  items[Math.floor(k.dice() * items.length)]!;

export const paintsOf = (k: Kit) => ({
  dust: k.paint({ color: 0x9d9382, rough: 0.98 }),
  concrete: [0xa49e92, 0x938d81, 0xb2ab9d].map((color) => k.paint({ color, rough: 0.92 })),
  wall: k.paint({ color: 0xd0cbc0, rough: 0.8, team: "first" }),
  iron: k.paint({ color: 0x5d3a28, rough: 0.85, metal: 0.2 }),
  steel: k.paint({ color: 0x7c8481, rough: 0.5, metal: 0.5 }),
  zinc: k.paint({ color: 0xb9beba, rough: 0.4, metal: 0.55 }),
  wood: k.paint({ color: 0x8a6a48, rough: 0.9 }),
  glass: k.paint({ color: 0x37413f, rough: 0.12 }),
  bright: [0xb03a28, 0x2f5f86, 0xd8a823, 0xd9d4c6].map((color) => k.paint({ color, rough: 0.6 })),
});
export type Paints = ReturnType<typeof paintsOf>;

export function shard(k: Kit, size: number, thick: number, paint: number): Piece {
  const sides = 5 + Math.floor(k.dice() * 3);
  const long = roll(k, 0.65, 1.35);
  const outline = Array.from({ length: sides }, (_, n): P2 => {
    const a = ((n + roll(k, -0.3, 0.3)) / sides) * Math.PI * 2;
    const r = size * roll(k, 0.36, 0.56);
    return [Math.cos(a) * r * long, (Math.sin(a) * r) / long];
  });
  return k.prism(outline, thick, paint, { bevel: 0.03, wear: 0.05, smooth: 5 }).turn(90, 0, 0);
}

export function spikes(k: Kit, { iron }: Paints, at: V3, count: number, long: number): Piece[] {
  if (!k.fine) return [];
  const lean = roll(k, 0, 6.28);
  return Array.from({ length: count }, (_, n) => {
    const [dx, dz] = [Math.cos(lean + n * 0.16), Math.sin(lean + n * 0.16)];
    const far = long * roll(k, 0.6, 1.1);
    const path: V3[] = [
      [at[0] + n * 0.16 * dz, at[1], at[2] - n * 0.16 * dx],
      [
        at[0] + n * 0.16 * dz + dx * far * 0.4,
        at[1] + far * 0.42,
        at[2] - n * 0.16 * dx + dz * far * 0.4,
      ],
      [
        at[0] + n * 0.16 * dz + dx * far,
        at[1] + far * roll(k, 0.1, 0.7),
        at[2] - n * 0.16 * dx + dz * far,
      ],
    ];
    return k.tube(path, 0.022, iron, { sides: 4 });
  });
}
