import {
  Fn,
  cameraPosition,
  clamp,
  dot,
  float,
  mix,
  normalize,
  positionWorld,
  reflect,
  smoothstep,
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
import { air, f1, f2, f3, f4, grainTexture, power } from "#/render/index.ts";
import { diceOf } from "#/rules/index.ts";

const LEVEL = -2.6;

function sea(): Mesh {
  const m = new MeshBasicNodeMaterial();
  m.colorNode = Fn(() => {
    const p = f2(positionWorld.xz);
    const drift = time.mul(0.012);
    const wave = (scale: number, way: number) =>
      f4(texture(grainTexture(), f2(p.mul(scale).add(vec2(drift.mul(way), drift.mul(0.7))))));
    const [a, b, c] = [wave(0.011, 1), wave(0.037, -1.3), wave(0.0043, 0.4)];
    const far = f1(cameraPosition.distance(positionWorld));
    const calm = smoothstep(1400, 60, far);
    const slope = f2(
      vec2(a.x.sub(0.5).add(b.y.sub(0.5)), a.w.sub(0.5).add(b.x.sub(0.5))).mul(
        calm.mul(0.17).add(0.02),
      ),
    );
    const n = f3(normalize(vec3(slope.x, 1, slope.y)));
    const way = f3(normalize(positionWorld.sub(cameraPosition)));
    const seen = f3(reflect(way, n).toVar());
    const up = f3(vec3(seen.x, seen.y.abs(), seen.z));
    const facing = clamp(dot(way.negate(), n), 0, 1);
    const shine = mix(float(0.03), float(1), power(float(1).sub(facing), 5));
    const deep = f3(mix(vec3(0.012, 0.03, 0.032), vec3(0.03, 0.055, 0.052), c.x)).mul(
      f3(air.sky).mul(2.2),
    );
    const glint = power(clamp(dot(up, f3(air.sun)), 0, 1), 260).mul(5);
    return f3(mix(deep, air.over(up).mul(0.9), shine).add(f3(air.light).mul(glint)));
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
