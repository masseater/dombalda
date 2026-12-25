import {
  Discard,
  Fn,
  If,
  cameraPosition,
  cameraViewMatrix,
  float,
  floor,
  frontFacing,
  fwidth,
  max,
  min,
  mix,
  mod,
  normalize,
  positionGeometry,
  positionWorld,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  MeshStandardNodeMaterial,
} from "three/webgpu";
import type { Node } from "three/webgpu";
import { air, either, either3, f1, f2, f3, f4, lamps } from "#/render/index.ts";
import type { F1, F4 } from "#/render/index.ts";
import { freshPaint } from "./facade.ts";
import type { Facade, Paint } from "./facade.ts";
import { furnished } from "./inside.ts";
import type { Lit } from "./lamplight.ts";
import { FINISH_STEP, acrossAt } from "./panel.ts";
import type { PanelTable } from "./panel.ts";
import { LOOSE } from "./state.ts";
import type { LotState } from "./state.ts";
import { FINISHES } from "./styles.ts";
import { who } from "./table.ts";
import { bitten, cracked, rubbleTone, shattered, shed } from "./tear.ts";
import type { Peep } from "./tear.ts";
import { dice1, flatGrain, lines, spun, unspun } from "./tsl.ts";

export const flat = <T extends Node>(node: T): T =>
  varying(node as unknown as Node<"vec4">).setInterpolation("flat") as unknown as T;

export function painted(paint: Paint, lit: Lit, run: () => void): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  m.colorNode = Fn(() => {
    run();
    paint.glow.addAssign(paint.color.mul(lit(f3(positionWorld), paint.normal)));
    return paint.color;
  })();
  m.roughnessNode = paint.rough;
  m.metalnessNode = paint.metal;
  m.emissiveNode = paint.glow;
  m.aoNode = paint.ao;
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(paint.normal, 0)).xyz);
  m.receivedShadowNode = ((shadow: F1) => shadow.mul(paint.sun)) as unknown as () => Node;
  return m;
}

export interface Makers {
  table: PanelTable;
  facade: Facade;
  state: LotState;
  peep: Peep;
  lit: Lit;
}

const THIN = float(0.012) as unknown as F1;
const [PLATE, CONCRETE] = (["plate", "concrete"] as const).map((name) =>
  Object.keys(FINISHES).indexOf(name),
) as [number, number];

export function wallMaterial(
  { table, facade, state, peep, lit }: Makers,
  torn: boolean,
): MeshStandardNodeMaterial {
  const { id, part } = who();
  const panel = table.read(id);
  const corner = positionGeometry.xy;
  const uv = vec2(acrossAt(panel, f1(corner.x), f1(corner.y)), corner.y.mul(panel.size.y));
  const home = f3(panel.at.xyz.add(spun(panel.turn, f3(vec3(uv, 0)))).toVar());
  const posed = state.posed(f1(panel.at.w), home, f1(step(1.5, part)), panel.turn);
  const p = f2(varying(uv));
  const [size, look, wall, trim] = [panel.size, panel.look, panel.wall, panel.trim].map((row) =>
    flat(row),
  ) as [F4, F4, F4, F4];
  const [turn, laid] = [f4(flat(posed.turn)), f4(flat(panel.turn))];
  const homeAt = f3(varying(home));
  const lot = f1(flat(panel.at.w));
  const side = f1(flat(part));
  const paint = freshPaint();
  const m = painted(paint, lit, () => {
    const kind = f1(floor(look.z.add(0.5)));
    const finish = f1(floor(kind.div(FINISH_STEP)));
    const skin = {
      p,
      size,
      style: f1(mod(kind, FINISH_STEP)),
      finish,
      seed: f1(look.w),
      wall: f3(wall.xyz),
      trim: f3(trim.xyz),
      shade: f1(trim.w),
      turn,
      homeY: f1(homeAt.y),
    };
    if (!torn) {
      facade(skin, paint);
      return;
    }
    const head = f4(state.head(lot).toVar());
    const shard = shattered(p);
    const [luck, chance] = [f1(shard.own.x.sub(0.5)), f1(shard.own.y.sub(0.5))];
    const c = f2(p.add(shard.heart).toVar());
    const rim = min(min(c.x, size.x.sub(c.x)), min(c.y, size.y.sub(c.y))).add(luck.mul(1.6));
    Discard(head.z.greaterThan(LOOSE.split - 0.5).and(rim.lessThan(0.5)));
    const aside = f3(positionWorld.add(spun(turn, f3(vec3(shard.heart, 0)))));
    const kept = f1(peep.kept(aside, luck).toVar());
    Discard(shed(kept, shard));
    const inward = f3(spun(laid, f3(vec3(shard.heart, 0))));
    const heart = f3(homeAt.add(inward).toVar());
    const tooth = flatGrain(f2(vec2(c.x.mul(0.021).add(look.w.mul(0.137)), lot.mul(0.071)))).x;
    const stub = heart.y.sub(min(tooth.sub(0.52).mul(24), 4.2)).add(luck.mul(1.5));
    const cut = heart.y.sub(head.y).add(luck.mul(2.5));
    const above = f1(either(head.z.greaterThan(LOOSE.stub - 0.5), stub, cut).toVar());
    If(
      side
        .greaterThan(0.5)
        .and(head.z.lessThan(LOOSE.split - 0.5))
        .and(either(side.greaterThan(1.5), above.negate(), above).greaterThan(0)),
      () => {
        Discard();
      },
    );
    const inner = trim.w.lessThan(-0.5);
    const cell = size.xy.div(size.zw);
    const q = p.sub(floor(p.div(cell)).mul(cell));
    const beam = step(q.y, 0.42).add(step(cell.y.sub(0.12), q.y));
    const post = step(q.x, 0.4).mul(step(mod(floor(p.x.div(cell.x)), 2), 0.5));
    const hold = f1(either(inner, 0, max(beam, post).min(1)));
    const wide = f2(max(fwidth(p), 0.006).toVar());
    const way = f3(unspun(turn, f3(normalize(positionWorld.sub(cameraPosition)))).toVar());
    const deep = wall.w.div(max(way.z.abs(), 0.18));
    const share = either(inner, 0.8, 1);
    const front = f1(bitten(state, lot, heart, hold, share).add(chance.mul(1.2)).toVar());
    const strained = f1(max(head.w, smoothstep(6, 0.4, front)).toVar());
    const glazed = facade({ ...skin, broken: f1(strained.mul(0.85)) }, paint);
    const bars = max(
      lines(
        f1(p.x.add(way.x.mul(deep).mul(0.5)).add(p.y.mul(2.1).sin().mul(0.06))),
        0.42,
        0.05,
        THIN,
      ),
      lines(f1(p.y.add(way.y.mul(deep).mul(0.5))), 0.42, 0.05, THIN),
    );
    const raw = rubbleTone(p);
    const inside = front.lessThan(0);
    const back = f1(float(1).toVar());
    If(inside, () => {
      const beyond = f2(p.add(way.xy.mul(deep)));
      const last = shattered(beyond);
      const depth = way.z.mul(deep);
      const to = f3(vec3(way.xy.mul(deep).add(last.heart), depth));
      const reached = f3(homeAt.add(spun(laid, to)));
      back.assign(bitten(state, lot, reached, hold, share).add(last.own.y.sub(0.5).mul(1.2)));
    });
    const solid = back.greaterThan(0);
    const barred = bars.greaterThan(0.5).and(front.greaterThan(-1.3));
    If(inside.and(solid.not()).and(barred.not()), () => {
      Discard();
    });
    const hidden = frontFacing.not();
    const within = f1(either(hidden.or(inner), 1, 0).toVar());
    If(within.greaterThan(0.5), () => {
      const upright = spun(laid, f3(vec3(0, 0, 1)))
        .y.abs()
        .lessThan(0.5);
      const room = furnished({ p, size, seed: f1(look.w), base: f3(wall.xyz), wide });
      const lamp = lines(p.x, 3.2, 0.16, wide.x).mul(lines(p.y, 2.6, 1.2, wide.y));
      const ceiling = f3(mix(vec3(0.6, 0.585, 0.54), vec3(0.95, 0.95, 0.9), lamp));
      const plaster = f3(mix(vec3(0.6, 0.575, 0.52), vec3(0.66, 0.64, 0.585), hold));
      const outside = f3(mix(plaster, vec3(0.03), glazed));
      const own = either3(upright, room.color, either3(hidden, ceiling, paint.color));
      const shown = f3(
        either3(inner, own, outside)
          .mul(vec3(1.08, 1, 0.88))
          .toVar(),
      );
      const lit = either(inner, either(upright, room.lit, step(0.5, dice1(look.w, 4))), 0);
      const tubes = lamp.mul(either(inner.and(hidden).and(upright.not()), 2.4, 0));
      paint.glow.assign(
        shown
          .mul(vec3(1, 0.86, 0.62))
          .mul(lit.mul(lamps).mul(tubes.add(0.8)))
          .add(
            f3(air.haze)
              .mul(either(inner, 0, glazed))
              .mul(0.62),
          ),
      );
      paint.color.assign(shown);
      paint.normal.assign(spun(turn, f3(vec3(0, 0, either(hidden, -1, 1)))));
      paint.rough.assign(0.9);
      paint.metal.assign(0);
      paint.ao.assign(0.52);
      paint.sun.assign(1);
    });
    const worn = f1(max(smoothstep(1.1, 0.2, front), smoothstep(0.9, 0.2, kept)).toVar());
    const glassy = finish.sub(PLATE).abs().lessThan(0.5);
    const { line, bare } = cracked(p, shard, strained);
    const dented = f1(
      step(LOOSE.split - 0.5, head.z)
        .mul(step(0.5, finish.sub(CONCRETE).abs()))
        .toVar(),
    );
    const solidly = f1(either(glassy.or(inner), 0, 1));
    const split = line.mul(solidly);
    const scab = f1(bare.mul(solidly).toVar());
    const mesh = max(lines(p.x, 0.32, 0.045, THIN), lines(p.y, 0.32, 0.045, THIN));
    const under = mix(raw.mul(0.82), vec3(0.16, 0.08, 0.045), mesh.mul(0.8));
    const fold = smoothstep(0.22, 0, shard.seam);
    const tilt = vec2(luck, chance).mul(dented).mul(1.3);
    const grit = smoothstep(0.42, 0.66, flatGrain(f2(p.mul(0.043)), 1).x).mul(dented);
    paint.normal.assign(normalize(paint.normal.add(spun(turn, f3(vec3(tilt, 0))))));
    paint.color.assign(paint.color.mul(float(1).sub(fold.mul(dented).mul(0.5))));
    paint.color.assign(mix(paint.color, vec3(0.33, 0.31, 0.275), grit.mul(0.8)));
    paint.color.assign(mix(paint.color, mix(raw, paint.color, 0.25), worn.mul(0.85)));
    paint.color.assign(mix(paint.color, under, scab));
    paint.color.assign(mix(paint.color, vec3(0.045, 0.04, 0.037), split.mul(0.85)));
    paint.rough.assign(mix(paint.rough, 0.95, worn));
    paint.glow.assign(paint.glow.mul(float(1).sub(max(worn, scab))));
    paint.metal.assign(paint.metal.mul(float(1).sub(worn)));
    If(inside, () => {
      paint.color.assign(either3(solid, raw.mul(0.9), vec3(0.17, 0.085, 0.05)));
      paint.rough.assign(0.95);
      paint.metal.assign(0);
      paint.glow.assign(vec3(0));
      paint.ao.assign(0.75);
      paint.sun.assign(1);
      paint.normal.assign(
        normalize(
          paint.normal
            .mul(0.4)
            .add(spun(turn, f3(way.negate())).mul(0.6))
            .add(vec3(0, 0.35, 0)),
        ),
      );
    });
  });
  m.positionNode = posed.at;
  m.shadowSide = DoubleSide;
  if (torn) m.side = DoubleSide;
  return m;
}

export function panelShape(): BufferGeometry {
  const g = new BufferGeometry();
  const put = (name: string, values: readonly number[]) =>
    g.setAttribute(name, new BufferAttribute(new Float32Array(values), 3));
  put("position", [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
  put("normal", [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
