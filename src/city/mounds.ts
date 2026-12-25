import {
  Discard,
  Fn,
  abs,
  cameraViewMatrix,
  cos,
  min,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  time,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { Color, MeshStandardNodeMaterial, PlaneGeometry } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import { f1, f2, f3 } from "#/render/index.ts";
import type { F1, F2 } from "#/render/index.ts";
import type { Lot, LotKind } from "#/rules/index.ts";
import { lamplight } from "./lamplight.ts";
import { burning } from "./openness.ts";
import type { Openness } from "./openness.ts";
import { rubbleAt } from "./rubble.ts";
import { Sheet, Table, who } from "./table.ts";
import { flatGrain } from "./tsl.ts";
import { flat } from "./walls.ts";

const SPILL = 2.2;
const INWARD = 3.6;
const REACH = 0.7;
const HIGH: Record<LotKind, number> = {
  house: 1.1,
  depot: 1,
  shop: 1.9,
  flat: 2.2,
  pencil: 2.2,
  office: 2.3,
  depart: 2.4,
  high: 2.6,
  gas: 0.7,
  rail: 0,
};

export interface Mound {
  lot: Lot;
  tint: number;
}

const seedOf = ({ id }: Lot): number => (id * 1.7) % 6.283;

export function moundAt(lot: Lot, x: number, z: number): number {
  const inner = Math.min(lot.w / 2 - Math.abs(x - lot.x), lot.d / 2 - Math.abs(z - lot.z));
  const share = Math.min(1, Math.max(0, (inner + SPILL) / (SPILL + INWARD)));
  const s = seedOf(lot);
  const wave =
    Math.sin(x * 0.43 + s) * Math.cos(z * 0.37 + s * 1.3) * 0.6 +
    Math.sin((x + z) * 0.81 + s * 2) * 0.4;
  return HIGH[lot.kind] * share * share * (3 - 2 * share) * (0.66 + 0.34 * wave);
}

export function moundMaterial(table: Table, open: Openness): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const { id } = who();
  const row = table.read(id);
  const [place, tone, more] = [row(0), row(1), row(2)];
  const inner = (p: F2): F1 =>
    f1(
      min(place.z.mul(0.5).sub(abs(p.x.sub(place.x))), place.w.mul(0.5).sub(abs(p.y.sub(place.y)))),
    );
  const highOf = (p: F2): F1 => {
    const s = more.x;
    const bump = flatGrain(f2(p.mul(0.13))).x.sub(0.5);
    const rise = smoothstep(-SPILL, INWARD, inner(p).add(bump.mul(1.6)));
    const wave = sin(p.x.mul(0.43).add(s))
      .mul(cos(p.y.mul(0.37).add(s.mul(1.3))))
      .mul(0.6)
      .add(sin(p.x.add(p.y).mul(0.81).add(s.mul(2))).mul(0.4));
    return f1(rise.mul(tone.w).mul(wave.mul(0.34).add(0.66).add(bump.mul(0.5))));
  };
  const at = f2(
    positionGeometry.xz
      .mul(place.zw.add(SPILL * 2))
      .add(place.xy)
      .toVar(),
  );
  const rise = f1(highOf(at).toVar());
  const slope = vec2(
    highOf(f2(at.add(vec2(REACH, 0)))).sub(rise),
    highOf(f2(at.add(vec2(0, REACH)))).sub(rise),
  ).div(REACH);
  m.positionNode = vec3(at.x, rise.add(0.02), at.y);
  const up = f3(varying(vec3(slope.x.negate(), 1, slope.y.negate())));
  const edge = f1(varying(inner(at)));
  const tint = f3(flat(tone).xyz);
  const p = f2(positionWorld.xz);
  const chips = rubbleAt(p, tint);
  m.colorNode = Fn(() => {
    const lay = smoothstep(-SPILL, 0.9, edge);
    Discard(chips.high.lessThan(lay.oneMinus().mul(1.15).sub(0.12)));
    const powder = flatGrain(f2(p.mul(0.09)), 1).x;
    return mix(chips.color, vec3(0.35, 0.33, 0.295), powder.mul(0.4));
  })();
  m.roughnessNode = f1(vec3(0.95).x);
  const fire = f3(flat(vec3(place.xy, more.y)));
  const beat = flatGrain(f2(vec2(time.mul(0.13).add(fire.x), fire.y).mul(0.37))).x;
  const core = f1(p.sub(fire.xy).length().toVar());
  const ember = smoothstep(0.62, 0.3, chips.ao).mul(smoothstep(5.5, 1, core));
  const normal = normalize(up.add(vec3(chips.normal.x, 0, chips.normal.z).mul(1.1)));
  const seen = open.seen(p);
  m.emissiveNode = vec3(1, 0.3, 0.055)
    .mul(ember.mul(beat.mul(3).add(2)).mul(fire.z))
    .add(chips.color.mul(lamplight(seen, f3(positionWorld), f3(normal))));
  m.aoNode = f1(chips.ao.mul(seen.x));
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(normal, 0)).xyz);
  return m;
}

const color = new Color();
export const moundTable = (mounds: readonly Mound[]): Table =>
  new Table(
    mounds.map(({ lot, tint }) => {
      color.set(tint);
      return [
        [lot.x, lot.z, lot.w, lot.d],
        [color.r, color.g, color.b, HIGH[lot.kind]],
        [seedOf(lot), burning(lot) ? 1 : 0, 0, 0],
      ];
    }),
    3,
  );

const grid = (steps: number): BufferGeometry =>
  new PlaneGeometry(1, 1, steps, steps).rotateX(-Math.PI / 2);

export function openMounds(
  mounds: readonly Mound[],
  open: Openness,
): { fine: Sheet; rough: Sheet } {
  const material = moundMaterial(moundTable(mounds), open);
  const sheet = (steps: number): Sheet => {
    const made = new Sheet(grid(steps), material, mounds.length);
    made.mesh.receiveShadow = true;
    return made;
  };
  return { fine: sheet(22), rough: sheet(7) };
}
