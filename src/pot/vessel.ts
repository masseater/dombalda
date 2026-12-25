import { attribute, float, normalWorld, positionWorld, texture, vec3 } from "three/tsl";
import { DoubleSide, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { beadMap, f1, f3, grainMap, lit, mixPaint, PALETTE, paintOf } from "#/gloss/index.ts";
import { geometryOf, joined, lathe, placed, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";

const BRASS = paintOf(PALETTE.brass);
const TARNISH = paintOf(0x7a4a22);

const metal = (soot: number): Coat => {
  const paint = mixPaint(BRASS, TARNISH, soot);
  return { raw: paint, done: paint, shine: 1.9 };
};

function handle(): Cast {
  const ring = tube(
    (v) => {
      const a = (v - 0.5) * Math.PI * 1.02;
      return [Math.cos(a) * 6.4, Math.sin(v * Math.PI) * 1.6, Math.sin(a) * 7];
    },
    (v) => 0.85 + Math.abs(v - 0.5) * 0.7,
    () => metal(0.1),
    14,
    40,
  );
  return ring;
}

export function vessel(radius: number): Group {
  const root = new Group();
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
  const dents = beadMap();
  const material = new MeshBasicNodeMaterial();
  const spot = positionWorld;
  const beat = texture(dents, spot.xz.mul(0.045).add(spot.y.mul(0.03))).rg.sub(0.5);
  material.colorNode = lit({
    tint: f3(attribute("raw", "vec3")),
    normal: f3(normalWorld.add(vec3(beat.x, 0, beat.y).mul(0.42)).normalize()),
    shine: f1(attribute("shine", "float")),
  });
  material.side = DoubleSide;
  root.add(new Mesh(geometryOf(cast), material));

  const tray = new MeshBasicNodeMaterial();
  const grain = grainMap();
  const fibre = texture(grain, spot.xz.mul(0.004).mul(vec3(1, 9, 0).xy)).r;
  const waver = texture(grain, spot.xz.mul(0.02));
  tray.colorNode = lit({
    tint: f3(vec3(...paintOf(0x7c2415)).mul(fibre.mul(0.7).add(0.55))),
    normal: f3(vec3(waver.r.sub(0.5).mul(0.05), 1, waver.g.sub(0.5).mul(0.05)).normalize()),
    shine: f1(float(1.2)),
  });
  const board = new Mesh(new PlaneGeometry(260, 170).rotateX(-Math.PI / 2), tray);
  board.position.y = -9;
  root.add(board);
  return root;
}
