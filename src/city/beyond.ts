import {
  Fn,
  cameraPosition,
  clamp,
  dot,
  float,
  floor,
  min,
  mix,
  normalize,
  positionWorld,
  reflect,
  sign,
  smoothstep,
  step,
  texture,
  time,
  vec2,
  vec3,
} from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
} from "three/webgpu";
import { air, either, f1, f2, f3, f4, grainTexture, lamps, power } from "#/render/index.ts";
import type { F2, F3 } from "#/render/index.ts";
import { diceOf } from "#/rules/index.ts";
import { dice1 } from "./tsl.ts";

const LEVEL = -2.6;
const [ACROSS, BESIDE] = [-640, 620];

function harbor(from: F2, way: F3): F3 {
  const [far, wide] = [
    either(way.z.lessThan(-0.02), from.y.sub(ACROSS).div(way.z.negate()), 1e5),
    either(way.x.abs().greaterThan(0.02), sign(way.x).mul(BESIDE).sub(from.x).div(way.x), 1e5),
  ];
  const reach = f1(min(far, wide).toVar());
  const hit = f2(from.add(way.xz.mul(reach)));
  const column = f1(
    floor(either(far.lessThan(wide), hit.x, hit.y).div(6.5))
      .add(700)
      .toVar(),
  );
  const high = f1(way.y.mul(reach));
  const top = dice1(column, 3).mul(dice1(column, 4)).mul(70).add(5);
  const hue = mix(vec3(1, 0.68, 0.36), vec3(0.92, 0.95, 0.88), step(0.55, dice1(column, 6)));
  return f3(
    hue
      .mul(step(0.4, dice1(column, 5)))
      .mul(smoothstep(top, 0, high))
      .mul(step(reach, 1600))
      .mul(lamps),
  );
}

function sea(): Mesh {
  const m = new MeshBasicNodeMaterial();
  m.colorNode = Fn(() => {
    const p = f2(positionWorld.xz);
    const drift = time.mul(0.011);
    const wave = (scale: number, way: number) =>
      f4(texture(grainTexture(), f2(p.mul(scale).add(vec2(drift.mul(way), drift.mul(0.6))))));
    const [a, b, c] = [wave(0.043, 1), wave(0.0137, -0.7), wave(0.0031, 0.2)];
    const far = f1(cameraPosition.distance(positionWorld));
    const calm = smoothstep(900, 40, far).mul(0.06).add(0.012);
    const slope = f2(
      vec2(a.x.add(b.w.mul(0.7)).sub(0.85), a.w.add(b.x.mul(0.7)).sub(0.85)).mul(calm),
    );
    const n = f3(normalize(vec3(slope.x, 1, slope.y)));
    const way = f3(normalize(positionWorld.sub(cameraPosition)));
    const seen = f3(reflect(way, n).toVar());
    const up = f3(vec3(seen.x, seen.y.abs(), seen.z));
    const facing = clamp(dot(way.negate(), n), 0, 1);
    const shine = mix(float(0.03), float(1), power(float(1).sub(facing), 5));
    const deep = f3(mix(vec3(0.014, 0.034, 0.036), vec3(0.032, 0.058, 0.055), c.x)).mul(
      f3(air.sky).mul(2.2),
    );
    const glint = power(clamp(dot(up, f3(air.sun)), 0, 1), 260).mul(5);
    const city = harbor(p, up).mul(shine).mul(1.5);
    return f3(mix(deep, air.over(up).mul(0.9), shine).add(f3(air.light).mul(glint)).add(city));
  })();
  const mesh = new Mesh(new PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2), m);
  mesh.position.y = LEVEL;
  return mesh;
}

function hills(): Mesh {
  const dice = diceOf(404);
  const steps = 220;
  const waves = Array.from({ length: 9 }, (_, n) => ({
    every: n + 2,
    shift: dice.between(0, 6.28),
    size: 1 / (n + 2),
  }));
  const spots: number[] = [];
  const index: number[] = [];
  const rows = [
    [2500, 0, 0],
    [2700, 0.55, 1],
    [2950, 1, 2],
    [3200, 0.6, 3],
  ] as const;
  for (const [far, share, k] of rows)
    for (let n = 0; n <= steps; n++) {
      const turn = (n / steps) * Math.PI * 2;
      const rise = waves.reduce(
        (sum, { every, shift, size }) => sum + Math.sin(turn * every + shift + k * 0.3) * size,
        0,
      );
      const rough = Math.sin(turn * 71 + k) * 8 + Math.sin(turn * 113 + k * 2) * 6;
      const back = 0.5 + 0.5 * Math.cos(turn + Math.PI * 0.5);
      const high = Math.max(0, 70 + rise * 150 + rough) * (0.25 + back * 0.9) * share;
      spots.push(Math.cos(turn) * far, LEVEL + high, Math.sin(turn) * far);
    }
  for (let row = 0; row < rows.length - 1; row++)
    for (let n = 0; n < steps; n++) {
      const at = row * (steps + 1) + n;
      index.push(at, at + 1, at + steps + 1, at + 1, at + steps + 2, at + steps + 1);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(spots), 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 1 });
  m.colorNode = mix(
    vec3(0.05, 0.075, 0.05),
    vec3(0.12, 0.14, 0.09),
    f1(texture(grainTexture(), positionWorld.xz.mul(0.0021)).x),
  );
  return new Mesh(shape, m);
}

export function beyond(): Group {
  const all = new Group();
  all.add(sea(), hills());
  return all;
}
