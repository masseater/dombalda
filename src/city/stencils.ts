import {
  Discard,
  Fn,
  cameraViewMatrix,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  smoothstep,
  texture,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { MeshStandardNodeMaterial, PlaneGeometry } from "three/webgpu";
import type { Mesh, Texture } from "three/webgpu";
import { f1, f2, f4 } from "#/render/index.ts";
import { STREETS, diceOf } from "#/rules/index.ts";
import { markOf } from "./marks.ts";
import type { MarkName } from "./marks.ts";
import type { Openness } from "./openness.ts";
import { ART } from "./signs.ts";
import { Sheet, Table, who } from "./table.ts";
import type { Row } from "./table.ts";
import { flatGrain } from "./tsl.ts";

const LANES = [2.85, 6.35, 9.7] as const;
const TURNS = ["right", "ahead", "aheadLeft"] as const satisfies readonly MarkName[];
const STREETS_X = STREETS.x.flatMap((x) => [x, -x]);

interface Stencil {
  name: MarkName;
  x: number;
  z: number;
  way: number;
  wide: number;
  long: number;
}

function avenue(all: Stencil[], street: number, way: 1 | -1): void {
  const at = (back: number, lane: number, name: MarkName, wide: number, long: number) =>
    all.push({
      name,
      x: street - way * (14 + back),
      z: -way * lane,
      way: way > 0 ? 0 : Math.PI,
      wide,
      long,
    });
  LANES.forEach((lane, n) => {
    for (const back of [6, 19]) at(back, lane, TURNS[n]!, 1.5, 5);
    at(29 + n * 0.4, lane, "diamond", 1.5, 5);
  });
  at(38, LANES[1], "speed", 1.7, 5.4);
}

function side(all: Stencil[], street: number, way: 1 | -1): void {
  const turn = way > 0 ? Math.PI / 2 : -Math.PI / 2;
  const x = street - way * 2.2;
  all.push({ name: "stop", x, z: way * 29.2, way: turn, wide: 1.7, long: 6.4 });
  all.push({ name: "slow", x, z: way * 58, way: turn, wide: 1.6, long: 4.6 });
}

function lids(all: Stencil[]): void {
  const dice = diceOf(616);
  const put = (x: number, z: number) => {
    const wide = dice.pick([0.72, 0.72, 0.98]);
    const name = dice.pick(["lid", "drain"] as const);
    all.push({ name, x, z, way: dice.between(0, 6), wide, long: wide });
  };
  for (let x = -330; x < 330; x += dice.between(9, 23))
    put(x, dice.between(1.6, 13) * dice.pick([1, -1]));
  for (const street of STREETS_X)
    for (let z = 28; z < 170; z += dice.between(11, 26))
      for (const way of [1, -1]) put(street + dice.between(-3.4, 3.4), z * way);
}

function placed(): Stencil[] {
  const all: Stencil[] = [];
  for (const street of STREETS_X)
    for (const way of [1, -1] as const) {
      avenue(all, street, way);
      side(all, street, way);
    }
  lids(all);
  return all;
}

export function stencils(art: Texture, open: Openness): Mesh {
  const all = placed();
  const table = new Table(
    all.map(({ name, x, z, way, wide, long }): Row => {
      const [u0, v0, u1, v1] = ART.mark[markOf(name)]!;
      return [
        [x, z, Math.cos(way), Math.sin(way)],
        [wide, long, 0, 0],
        [u0, v0, u1, v1],
      ];
    }),
    3,
  );
  const { id } = who();
  const row = table.read(id);
  const [place, size, rect] = [row(0), row(1), row(2)];
  const m = new MeshStandardNodeMaterial({
    roughness: 0.75,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const [across, along] = [positionGeometry.x.mul(size.x), positionGeometry.y.mul(size.y)];
  m.positionNode = vec3(
    place.x.add(along.mul(place.z)).add(across.mul(place.w)),
    0.012,
    place.y.sub(along.mul(place.w)).add(across.mul(place.z)),
  );
  const uv = f2(
    varying(
      vec2(
        mix(rect.x, rect.z, positionGeometry.x.add(0.5)),
        mix(rect.y, rect.w, positionGeometry.y.add(0.5)),
      ),
    ),
  );
  const p = f2(positionWorld.xz);
  const ink = f4(texture(art, uv));
  const seen = open.seen(p);
  m.colorNode = Fn(() => {
    const chip = flatGrain(f2(p.mul(0.31)), 0);
    const worn = smoothstep(0.42, 0.7, chip.w.mul(0.6).add(chip.x.mul(0.5)));
    Discard(ink.w.lessThan(worn.mul(0.5).add(0.3).add(seen.y)));
    return ink.xyz.div(ink.w.max(0.05)).mul(worn.mul(-0.25).add(0.72));
  })();
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  m.aoNode = f1(seen.x.mul(0.92).add(0.05));
  const sheet = new Sheet(new PlaneGeometry(1, 1), m, all.length);
  sheet.show(all.map((_, n) => n));
  sheet.mesh.receiveShadow = true;
  return sheet.mesh;
}
