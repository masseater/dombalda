import {
  Discard,
  Fn,
  If,
  cameraViewMatrix,
  float,
  floor,
  frontFacing,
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
import { either, either3, f1, f2, f3, f4 } from "#/render/index.ts";
import type { F1, F4 } from "#/render/index.ts";
import { freshPaint } from "./facade.ts";
import type { Facade, Paint } from "./facade.ts";
import { FINISH_STEP, acrossAt } from "./panel.ts";
import type { PanelTable } from "./panel.ts";
import { LOOSE } from "./state.ts";
import type { LotState } from "./state.ts";
import { FINISHES } from "./styles.ts";
import { who } from "./table.ts";
import { bitten, cracks, ragged, rubbleTone } from "./tear.ts";
import type { Peep } from "./tear.ts";
import { flatGrain, lines, spun } from "./tsl.ts";

export const flat = <T extends Node>(node: T): T =>
  varying(node as unknown as Node<"vec4">).setInterpolation("flat") as unknown as T;

export function painted(paint: Paint, run: () => void): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  m.colorNode = Fn(() => {
    run();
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
}

const THIN = float(0.012) as unknown as F1;
const PLATE = Object.keys(FINISHES).indexOf("plate");

export function wallMaterial(
  { table, facade, state, peep }: Makers,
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
  const turn = f4(flat(posed.turn));
  const homeAt = f3(varying(home));
  const lot = f1(flat(panel.at.w));
  const side = f1(flat(part));
  const paint = freshPaint();
  const m = painted(paint, () => {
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
    Discard(peep.gone(f3(positionWorld)));
    const head = f4(state.head(lot).toVar());
    const rough = f1(ragged(p).toVar());
    const tooth = flatGrain(f2(vec2(p.x.mul(0.021).add(look.w.mul(0.137)), lot.mul(0.071)))).x;
    const stub = homeAt.y.sub(min(tooth.sub(0.52).mul(24), 4.2)).add(rough.mul(3));
    const cut = homeAt.y.sub(head.y).add(rough.mul(5));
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
    const { way } = facade(skin, paint);
    const deep = wall.w.div(max(way.z.abs(), 0.18));
    const ahead = f3(spun(turn, f3(way.mul(deep))));
    const bite = bitten(state, lot, homeAt, ahead, rough, hold, either(inner, 0.8, 1));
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
    const inside = bite.front.lessThan(0);
    const solid = bite.back.greaterThan(0);
    const barred = bars.greaterThan(0.5).and(bite.front.greaterThan(-1.3));
    If(inside.and(solid.not()).and(barred.not()), () => {
      Discard();
    });
    If(frontFacing.not(), () => {
      const plaster = f3(mix(vec3(0.5, 0.48, 0.43), vec3(0.62, 0.6, 0.55), hold));
      const lamp = lines(p.x, 3.2, 0.16, THIN).mul(lines(p.y, 2.6, 1.2, THIN));
      const ceiling = f3(mix(vec3(0.55, 0.54, 0.5), vec3(0.9, 0.9, 0.86), lamp));
      paint.color.assign(either3(inner, ceiling, plaster));
      paint.normal.assign(spun(turn, f3(vec3(0, 0, -1))));
      paint.rough.assign(0.9);
      paint.metal.assign(0);
      paint.glow.assign(vec3(0));
      paint.ao.assign(0.42);
      paint.sun.assign(1);
    });
    const worn = f1(smoothstep(1.2, 0, bite.front).toVar());
    const strained = f1(max(head.w, smoothstep(5, 0.4, bite.front)));
    const glassy = finish.sub(PLATE).abs().lessThan(0.5);
    const split = f1(either(glassy.or(inner), 0, cracks(p, strained).mul(strained)));
    paint.color.assign(mix(paint.color, mix(raw, paint.color, 0.25), worn.mul(0.85)));
    paint.color.assign(mix(paint.color, vec3(0.035, 0.032, 0.03), split.mul(0.9)));
    paint.rough.assign(mix(paint.rough, 0.95, worn));
    paint.glow.assign(paint.glow.mul(float(1).sub(max(worn, head.w))));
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
