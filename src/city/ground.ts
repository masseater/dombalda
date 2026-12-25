import {
  Fn,
  abs,
  cameraViewMatrix,
  clamp,
  float,
  floor,
  fract,
  hash,
  max,
  min,
  mix,
  mod,
  normalize,
  positionWorld,
  sign,
  smoothstep,
  step,
  uniformArray,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { Mesh, MeshStandardNodeMaterial, PlaneGeometry } from "three/webgpu";
import { either, f1, f2, f3, f4, lamps } from "#/render/index.ts";
import type { F1, F2, F3, F4 } from "#/render/index.ts";
import { EDGE, PLAZA, STREETS, WHEEL } from "#/rules/index.ts";
import type { Openness } from "./openness.ts";
import { rubbleAt } from "./rubble.ts";
import { cover, dice1, grainOn, lines } from "./tsl.ts";
import type { Num } from "./tsl.ts";

export const ROAD = {
  kerb: 15,
  walk: 26,
  median: 1.1,
  lanes: [4.6, 8.1],
  edge: 11.2,
  lane: 4.4,
  side: 7,
} as const;

interface Tiles {
  seams: F1;
  tint: F1;
}

const POLES = 22;

const inside = (at: F1, low: Num, high: Num, wide: F1): F1 => cover(at, low, high, wide);

const nearestStreet = (x: F1): F1 => {
  const streets = uniformArray<"float">([...STREETS.x], "float");
  const far = abs(x);
  const n = clamp(floor(far.sub(33).div(66)), 0, STREETS.x.length - 1);
  return f1(far.sub(f1(streets.element(n.toInt()))));
};

function asphalt(p: F2, grain: ReturnType<typeof grainOn>, seam: F1): F3 {
  const cloud = f4(grain.read(p, [0.013, 0.013]).toVar());
  const mid = f4(grain.read(p, [0.071, 0.071]).toVar());
  const fine = f4(grain.read(p, [0.61, 0.61]).toVar());
  const cell = f2(floor(vec2(p.x.div(11), p.y.div(5.5))).toVar());
  const own = f2(vec2(fract(p.x.div(11)), fract(p.y.div(5.5))));
  const [a, b, c] = [1, 2, 3].map((n) => dice1(cell.x.add(80), cell.y.add(60), n)) as [F1, F1, F1];
  const low = vec2(a.mul(0.4), b.mul(0.5));
  const high = vec2(low.x.add(c.mul(0.45).add(0.1)), low.y.add(a.mul(0.3).add(0.14)));
  const off = max(
    max(low.x.sub(own.x), own.x.sub(high.x)).mul(11),
    max(low.y.sub(own.y), own.y.sub(high.y)).mul(5.5),
  );
  const patched = step(0.62, dice1(cell.x.add(80), cell.y.add(60), 9));
  const patch = f1(step(off, 0).mul(patched));
  const tar = f1(smoothstep(0.05, 0.02, abs(off)).mul(patched));
  const tone = mix(float(0.098), float(0.15), cloud.x);
  const fresh = mix(tone, mix(float(0.06), float(0.125), c), patch);
  const speck = fine.w.sub(0.5).mul(0.05).add(fine.y.sub(0.5).mul(0.04));
  const crack = smoothstep(0.32, 0.75, mid.z).mul(patch.oneMinus());
  const stain = smoothstep(0.62, 0.82, mid.w).mul(0.35);
  const color = fresh
    .add(speck)
    .mul(float(1).sub(max(crack.mul(0.7), stain)))
    .mul(float(1).sub(tar.mul(0.75)).mul(seam));
  return f3(vec3(color.mul(1.02), color, color.mul(0.965)));
}

const PARK = { from: 85.4, half: 59, ring: 30 } as const;

function park(p: F2, { worn, broad, seams, tint }: Record<"worn" | "broad", F4> & Tiles) {
  const [wx, wz] = [f1(p.x), f1(p.y.sub(WHEEL.z))];
  const far = f1(vec2(wx, wz).length().toVar());
  const [ax, az] = [f1(abs(wx)), f1(abs(wz))];
  const cross = abs(ax.sub(az)).mul(0.707).sub(2.4);
  const rim = min(min(float(PARK.half - 6).sub(ax), p.y.sub(91)), float(174).sub(p.y));
  const walk = max(ax.sub(5), p.y.sub(WHEEL.z));
  const off = f1(min(min(far.sub(PARK.ring), cross), min(rim, walk)).toVar());
  const path = smoothstep(0.12, -0.12, off);
  const edge = smoothstep(0.2, 0.08, abs(off));
  const blade = worn.w.mul(0.5).add(worn.y.mul(0.35)).add(0.35);
  const grass = mix(vec3(0.052, 0.078, 0.024), vec3(0.125, 0.14, 0.05), broad.x).mul(blade);
  const bare = smoothstep(0.62, 0.86, worn.x.mul(0.55).add(broad.w.mul(0.6)));
  const lawn = mix(grass, vec3(0.2, 0.155, 0.1).mul(blade), bare);
  const ring = lines(far, 3.2, 0.3, f1(max(far.fwidth(), 0.01)));
  const brick = mix(vec3(0.3, 0.2, 0.15), vec3(0.42, 0.33, 0.26), tint)
    .mul(ring.mul(0.22).add(1))
    .mul(seams.mul(-0.4).add(1));
  const color = mix(mix(lawn, brick, path), vec3(0.42, 0.405, 0.37), edge);
  return {
    color: f3(color),
    on: f1(step(PARK.from, p.y).mul(step(abs(p.x), PARK.half))),
  };
}

export function groundMaterial(open: Openness): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const rough = f1(float(0.9).toVar());
  const glow = f3(vec3(0).toVar());
  const p = f2(positionWorld.xz);
  const seen = open.seen(p);
  const bits = rubbleAt(p, f3(vec3(0.5, 0.485, 0.45)));
  const laid = f1(smoothstep(0, 0.12, bits.high.add(seen.y.mul(seen.y).mul(1.2)).sub(1.02)));
  m.colorNode = Fn(() => {
    const grain = grainOn(p);
    const [ax, az] = [f1(abs(p.x).toVar()), f1(abs(p.y).toVar())];
    const wx = f1(max(abs(p.x.dFdx()).add(abs(p.x.dFdy())), 0.004).toVar());
    const wz = f1(max(abs(p.y.dFdx()).add(abs(p.y.dFdy())), 0.004).toVar());
    const cross = f1(nearestStreet(p.x).toVar());
    const ac = f1(abs(cross).toVar());
    const worn = f4(grain.read(p, [0.34, 0.34]).toVar());
    const wear = f1(smoothstep(0.24, 0.5, worn.w.mul(0.6).add(worn.x.mul(0.5))).toVar());

    const broad = f4(grain.read(p, [0.017, 0.019]).toVar());
    const spots = smoothstep(0.66, 0.8, worn.w).mul(0.16);
    const dirt = f1(broad.x.mul(0.26).add(0.84).sub(spots).toVar());

    const town = step(PLAZA.x, ax);
    const avenue = inside(az, -9, ROAD.kerb, wz);
    const walkway = inside(az, ROAD.kerb, ROAD.walk, wz);
    const crossing = inside(ac, -9, ROAD.lane, wx)
      .mul(step(ROAD.walk - 11, az))
      .mul(step(az, 172))
      .mul(town);
    const crossWalk = inside(ac, ROAD.lane, ROAD.side, wx)
      .mul(step(ROAD.walk, az))
      .mul(step(az, 172))
      .mul(town);
    const back = f1(abs(az.sub(STREETS.z[1])).toVar());
    const lane = inside(back, -9, ROAD.lane, wz).mul(step(PLAZA.x + 32, ax));
    const laneWalk = inside(back, ROAD.lane, ROAD.side, wz).mul(step(PLAZA.x + 32, ax));
    const under = f1(abs(az.sub(STREETS.z[0])).toVar());
    const alley = inside(under, -9, 7.4, wz);
    const road = f1(max(max(avenue, crossing), max(lane, alley.mul(0.999))).toVar());
    const walk = f1(
      max(walkway.mul(crossing.oneMinus()), max(crossWalk, laneWalk)).mul(road.oneMinus()).toVar(),
    );

    const open1 = f1(step(ROAD.side + 0.6, ac).mul(town));
    const dashX = f1(cover(f1(mod(p.x, 10)), 0, 5, wx));
    const dashZ = f1(cover(f1(mod(p.y, 10)), 0, 5, wz));
    const line = (at: F1, mid: number, wide: F1): F1 => cover(at, mid - 0.075, mid + 0.075, wide);
    const lanes = max(
      max(line(az, ROAD.lanes[0], wz), line(az, ROAD.lanes[1], wz)).mul(dashX),
      line(az, ROAD.edge, wz),
    ).mul(open1);
    const middle = max(line(az, ROAD.median + 0.25, wz), 0)
      .mul(step(ROAD.side + 5, ac))
      .mul(step(PLAZA.x, ax));
    const bars = lines(f1(p.y.add(0.225)), 0.9, 0.45, wz);
    const zebra = inside(ac, 8, 12, wx)
      .mul(step(az, ROAD.kerb - 0.4))
      .mul(bars)
      .mul(town);
    const stopSide = step(0, sign(cross).mul(sign(p.x)).mul(sign(p.y)));
    const stopLine = inside(ac, 13.8, 14.25, wx)
      .mul(stopSide)
      .mul(step(az, ROAD.edge))
      .mul(step(ROAD.median, az))
      .mul(town);
    const barsX = lines(f1(cross.add(0.225)), 0.9, 0.45, wx);
    const zebraX = inside(az, 17.5, 21.5, wz)
      .mul(step(ac, ROAD.lane - 0.2))
      .mul(barsX)
      .mul(town);
    const inCross = step(ROAD.walk - 1, az)
      .mul(step(ac, ROAD.lane))
      .mul(town)
      .mul(step(ROAD.side, back))
      .mul(step(7.4, under));
    const crossMid = line(f1(ac), 0, wx).mul(dashZ).mul(inCross);
    const crossEdge = line(ac, ROAD.lane - 0.35, wx).mul(inCross);
    const laneMid = line(back, 0, wz).mul(dashX).mul(open1).mul(step(66, ax));
    const laneEdge = line(back, ROAD.lane - 0.35, wz)
      .mul(open1)
      .mul(step(66, ax));
    const white = f1(
      clamp(
        max(
          max(max(lanes, middle), max(zebra, stopLine)),
          max(max(zebraX, max(crossMid, crossEdge)), max(laneMid, laneEdge)),
        ),
        0,
        1,
      ).toVar(),
    );

    const track = smoothstep(
      0.55,
      0.1,
      abs(abs(f1(mod(az.sub(1.1), 3.5)).sub(1.75)).sub(0.85)),
    ).mul(avenue);
    const drip = smoothstep(0.7, 0.05, abs(f1(mod(az.sub(1.1), 3.5)).sub(1.75)))
      .mul(avenue)
      .mul(worn.x);
    const tar = asphalt(p, grain, f1(track.mul(0.05).add(1).sub(drip.mul(0.12))));
    const paintOn = white.mul(wear.mul(0.5).add(0.5));
    const roadColor = f3(mix(tar, vec3(0.66, 0.655, 0.62), paintOn));

    const brick = f2(vec2(p.x.div(0.6), p.y.div(0.3)));
    const course = floor(brick.y);
    const slab = f2(floor(vec2(brick.x.add(mod(course, 2).mul(0.5)), brick.y)));
    const near = f1(smoothstep(0.34, 0.07, max(wx, wz)).toVar());
    const tint = f1(mix(0.42, hash(slab.x.add(slab.y.mul(211)).add(90000)), near));
    const joint = max(
      lines(f1(p.x.add(mod(course, 2).mul(0.3))), 0.6, 0.02, wx),
      lines(p.y, 0.3, 0.02, wz),
    );
    const paving = f3(
      mix(vec3(0.315, 0.3, 0.275), vec3(0.4, 0.38, 0.345), tint)
        .mul(mix(float(1), vec3(0.86, 0.72, 0.62), step(0.83, tint)))
        .mul(dirt)
        .mul(joint.mul(-0.4).add(1)),
    );
    const guide = max(
      inside(az, 21.3, 21.7, wz).mul(step(ROAD.side, ac)).mul(town),
      inside(az, 15.7, 16.3, wz)
        .mul(inside(ac, 8, 12, wx))
        .mul(town),
    );
    const studs = lines(p.x, 0.1, 0.05, wx)
      .mul(lines(p.y, 0.1, 0.05, wz))
      .mul(0.25);
    const walkColor = f3(
      mix(
        paving,
        vec3(0.62, 0.4, 0.045).mul(worn.x.mul(0.35).add(0.75)).mul(studs.add(0.9)),
        guide,
      ),
    );

    const row = f1(floor(p.y.div(0.4)));
    const shift = f1(p.x.add(mod(row, 2).mul(0.4)).toVar());
    const square = f1(mix(0.45, hash(floor(shift.div(0.8)).add(row.mul(173)).add(70000)), near));
    const seams = max(lines(shift, 0.8, 0.016, wx), lines(p.y, 0.4, 0.016, wz));
    const stripe = max(lines(p.x, 3.2, 0.2, wx), lines(p.y, 3.2, 0.2, wz));
    const plazaColor = f3(
      mix(vec3(0.36, 0.345, 0.32), vec3(0.47, 0.45, 0.415), square)
        .mul(mix(float(1), vec3(0.8, 0.68, 0.6), step(0.88, square)))
        .mul(stripe.mul(-0.26).add(1))
        .mul(dirt)
        .mul(seams.mul(-0.4).add(1)),
    );
    const slabs = max(lines(p.x, 4, 0.03, wx), lines(p.y, 4, 0.03, wz));
    const cloud = f4(grain.read(p, [0.021, 0.021]));
    const yard = f3(
      mix(vec3(0.2, 0.19, 0.17), vec3(0.34, 0.325, 0.295), cloud.x)
        .mul(worn.w.mul(0.4).add(0.75))
        .mul(slabs.mul(-0.4).add(1)),
    );
    const plaza = f1(
      max(
        step(ax, PLAZA.x).mul(step(ROAD.kerb, az)).mul(step(az, PLAZA.z)),
        step(ROAD.kerb, az).mul(step(az, 43)).mul(step(267, ax)),
      ),
    );
    const green = park(p, { worn, broad, seams: f1(seams), tint: square });
    const base = f3(mix(mix(yard, plazaColor, plaza), green.color.mul(dirt), green.on));
    const kerbs = max(
      line(az, ROAD.kerb, wz).mul(step(ROAD.lane + 1.5, ac)),
      max(
        line(ac, ROAD.lane, wx).mul(crossWalk.add(inCross).min(1)),
        line(back, ROAD.lane, wz).mul(step(66, ax)),
      ),
    );
    let color = f3(mix(mix(base, walkColor, walk.mul(plaza.oneMinus())), roadColor, road));
    color = f3(mix(color, vec3(0.47, 0.455, 0.42), min(kerbs.mul(1.4), 1)));
    const gutter = inside(az, ROAD.kerb - 0.55, ROAD.kerb - 0.08, wz)
      .mul(step(ROAD.lane + 1.5, ac))
      .mul(step(az, ROAD.kerb));
    color = f3(mix(color, vec3(0.33, 0.32, 0.295).mul(dirt), gutter.mul(0.85)));
    const powder = smoothstep(0.02, 0.75, seen.y.mul(worn.x.mul(0.7).add(0.65)));
    color = f3(mix(color, vec3(0.4, 0.38, 0.34).mul(worn.w.mul(0.35).add(0.75)), powder.mul(0.8)));
    color = f3(mix(color, mix(bits.color, vec3(0.38, 0.36, 0.325), 0.3), laid));
    rough.assign(mix(mix(float(0.88), float(0.7), paintOn).sub(track.mul(0.08)), 0.95, laid));
    const pool = (x: F1, z: F1): F1 => {
      const off = x.mul(x).add(z.mul(z)).div(30).add(1);
      return f1(float(1).div(off.mul(off)));
    };
    const alongX = f1(abs(mod(p.x.add(POLES / 2), POLES).sub(POLES / 2)));
    const awayFromStreet = step(8, ac.add(step(ax, 33).mul(20)));
    const main = pool(alongX, f1(az.sub(13.6))).mul(awayFromStreet);
    const alongZ = f1(abs(mod(az.sub(4), 24).sub(12)));
    const lesser = pool(f1(ac.sub(4.6)), alongZ)
      .mul(step(27, az))
      .mul(step(33, ax));
    const shopAt = f1(p.x.div(9.5).add(sign(p.y).mul(0.37)).toVar());
    const beside = f1(fract(shopAt));
    const windows = smoothstep(17.5, 26, az)
      .mul(step(az, 27))
      .mul(smoothstep(0, 0.3, beside).mul(smoothstep(1, 0.7, beside)))
      .mul(dice1(floor(shopAt.add(90)), 5))
      .mul(town)
      .mul(crossing.oneMinus());
    const warm = vec3(1, 0.72, 0.42).mul(main.mul(0.95).add(lesser.mul(0.6)));
    const shopLight = vec3(1, 0.88, 0.7).mul(windows.mul(clamp(seen.y.mul(-4).add(1), 0, 1)));
    glow.assign(color.mul(warm.add(shopLight.mul(0.5))).mul(lamps));
    return color;
  })();
  m.roughnessNode = rough;
  m.emissiveNode = glow;
  m.aoNode = f1(either(seen.x.greaterThan(0.001), seen.x, 0.4))
    .mul(mix(float(1), bits.ao, laid))
    .mul(0.92)
    .add(0.05);
  const leaning = mix(vec3(0, 1, 0), bits.normal, laid);
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(leaning, 0)).xyz);
  return m;
}

export function streets(open: Openness): Mesh {
  const shape = new PlaneGeometry(EDGE.x * 2 + 4, EDGE.z * 2 + 4).rotateX(-Math.PI / 2);
  const mesh = new Mesh(shape, groundMaterial(open));
  mesh.receiveShadow = true;
  return mesh;
}
