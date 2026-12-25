import { float, normalWorld, positionWorld, texture, vec3 } from "three/tsl";
import { DoubleSide, Mesh, MeshBasicNodeMaterial } from "three/webgpu";
import { beadMap, f1, f3, lit, mixPaint, PALETTE, paintOf, paints } from "#/gloss/index.ts";
import { geometryOf, joined, lathe, placed, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";

const BRASS = paintOf(PALETTE.brass);
const TARNISH = paintOf(0x7a4a22);

const metal = (soot: number): Coat => {
  const paint = mixPaint(BRASS, TARNISH, soot);
  return { raw: paint, done: paint, shine: 1.9 };
};

function handle(): Cast {
  return tube(
    (v) => {
      const a = (v - 0.5) * Math.PI * 1.02;
      return [Math.cos(a) * 6.4, Math.sin(v * Math.PI) * 1.6, Math.sin(a) * 7];
    },
    (v) => 0.85 + Math.abs(v - 0.5) * 0.7,
    () => metal(0.1),
    14,
    40,
  );
}

export function vessel(radius: number): Mesh {
  const wall = lathe(
    [
      [radius - 1.4, -1.2],
      [radius - 0.2, -0.2],
      [radius + 0.5, 1.5],
      [radius + 0.9, 2.7],
      [radius + 1.8, 3.35],
      [radius + 3, 3.1],
      [radius + 3.3, 2.1],
      [radius + 2.4, 0.4],
      [radius + 1.4, -4],
      [radius - 1.5, -9],
    ],
    (_, v) => metal(v < 0.24 ? 0.85 - v * 2 : v > 0.72 ? 0.5 : 0.05),
    150,
    5,
  );
  const cast = joined([
    wall,
    placed(handle(), { at: [radius + 1.6, 1.4, 0] }),
    placed(handle(), { at: [-radius - 1.6, 1.4, 0], turn: [0, Math.PI, 0] }),
  ]);
  const material = new MeshBasicNodeMaterial();
  const spot = positionWorld;
  const beat = texture(beadMap(), spot.xz.mul(0.045).add(spot.y.mul(0.03))).rg.sub(0.5);
  const { raw, shine } = paints();
  material.colorNode = lit({
    tint: raw,
    normal: f3(normalWorld.add(vec3(beat.x, 0, beat.y).mul(0.2)).normalize()),
    shine,
    blur: f1(float(0.8)),
  });
  material.side = DoubleSide;
  return new Mesh(geometryOf(cast), material);
}
