import {
  Discard,
  If,
  abs,
  float,
  floor,
  fract,
  hash,
  max,
  min,
  mix,
  normalGeometry,
  positionGeometry,
  positionWorld,
  select,
  sin,
  smoothstep,
  step,
  texture,
  time,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { BoxGeometry, Color } from "three/webgpu";
import type {
  BufferGeometry,
  MeshStandardNodeMaterial,
  Quaternion,
  Texture,
  Vector3,
} from "three/webgpu";
import { either, either3, f1, f2, f3, f4, lamps } from "#/render/index.ts";
import type { F1, F4 } from "#/render/index.ts";
import { freshPaint } from "./facade.ts";
import type { Lit } from "./lamplight.ts";
import type { Art } from "./signs.ts";
import type { LotState } from "./state.ts";
import { Table, who } from "./table.ts";
import type { Row } from "./table.ts";
import { bitten, shattered, shed } from "./tear.ts";
import type { Peep } from "./tear.ts";
import { grainOn, lines, spun } from "./tsl.ts";
import { flat, painted } from "./walls.ts";

const LOOKS = [
  "plain",
  "metal",
  "bars",
  "frost",
  "tank",
  "louver",
  "sign",
  "slab",
  "ribbed",
  "block",
  "leaf",
  "wood",
  "lamp",
  "stripe",
  "gravel",
  "cloth",
  "kawara",
] as const;
export type BoxLook = (typeof LOOKS)[number];

export interface Box {
  lot: number;
  at: Vector3;
  turn: Quaternion;
  size: readonly [number, number, number];
  look: BoxLook;
  color: number;
  seed: number;
  art?: Art;
  lit?: number;
  flaw?: number;
  shade?: number;
  inner?: boolean;
  ruin?: boolean;
}

const color = new Color();
const rowOf = ({ at, turn, size, look, seed, art = [0, 0, 0, 0], ...box }: Box): Row => {
  color.setHex(box.color);
  return [
    [at.x, at.y, at.z, box.lot],
    [turn.x, turn.y, turn.z, turn.w],
    [size[0], size[1], size[2], LOOKS.indexOf(look)],
    [color.r, color.g, color.b, seed],
    [art[0], art[1], art[2], art[3]],
    [box.shade ?? 0.9, box.lit ?? 0, box.flaw ?? 0, 0],
  ];
};

export const boxTable = (boxes: readonly Box[]): Table => new Table(boxes.map(rowOf), 6);
export const boxShape = (): BufferGeometry => new BoxGeometry(1, 1, 1);

const kindOf = (look: BoxLook): number => LOOKS.indexOf(look);

export interface BoxMakers {
  table: Table;
  art: Texture;
  state: LotState;
  peep: Peep;
  lit: Lit;
}

export function boxMaterial(
  { table, art, state, peep, lit }: BoxMakers,
  torn: boolean,
): MeshStandardNodeMaterial {
  const { id, part } = who();
  const row = table.read(id);
  const [place, turn, size, tone, rect, rest] = [0, 1, 2, 3, 4, 5].map((n) => row(n)) as [
    F4,
    F4,
    F4,
    F4,
    F4,
    F4,
  ];
  const own = f3(positionGeometry.mul(size.xyz));
  const home = f3(place.xyz.add(spun(turn, own)).toVar());
  const posed = state.posed(f1(place.w), home, f1(step(1.5, part)), turn);
  const local = f3(varying(own));
  const facing = f3(varying(normalGeometry));
  const outward = f3(varying(spun(posed.turn, f3(normalGeometry))));
  const homeAt = f3(varying(home));
  const [span, ink, sheet, more] = [size, tone, rect, rest].map((each) => flat(each)) as [
    F4,
    F4,
    F4,
    F4,
  ];
  const [lot, laid] = [f1(flat(place.w)), f4(flat(turn))];
  const paint = freshPaint();
  const m = painted(paint, lit, () => {
    const isTop = facing.y.abs().greaterThan(0.5);
    const isEnd = facing.x.abs().greaterThan(0.5);
    const at = f2(select(isTop, local.xz, select(isEnd, local.zy, local.xy)).toVar());
    const wide = f2(select(isTop, span.xz, select(isEnd, span.zy, span.xy)).toVar());
    const p = f2(at.add(wide.mul(0.5)).toVar());
    const grain = grainOn(at);
    const cloud = f4(grain.read(at, [0.031, 0.037], ink.w.mul(0.137)).toVar());
    const close = f4(grain.read(at, [0.21, 0.21], ink.w.mul(0.071)).toVar());
    const run = f4(grain.read(at, [0.16, 0.017], ink.w.mul(0.21)).toVar());
    const fine = f1(
      max(abs(at.x.dFdx()).add(abs(at.x.dFdy())), abs(at.y.dFdx()).add(abs(at.y.dFdy()))).toVar(),
    );
    const flip = either(facing.z.lessThan(0).or(facing.x.greaterThan(0)), -1, 1);
    const u = f1(at.x.div(wide.x).mul(flip).add(0.5));
    const v = f1(p.y.div(wide.y));
    const sheetAt = vec2(mix(sheet.x, sheet.z, u), mix(sheet.y, sheet.w, v));
    const drawn = f3(texture(art, sheetAt).rgb.toVar());
    const kind = f1(floor(span.w.add(0.5)));
    const is = (look: BoxLook) => abs(kind.sub(kindOf(look))).lessThan(0.5);
    const side = f1(either(isTop, 0, 1));
    const edge = min(min(p.x, wide.x.sub(p.x)), min(p.y, wide.y.sub(p.y)));
    const rim = f1(smoothstep(0.05, 0, edge).mul(smoothstep(0.08, 0.02, fine)));

    if (torn) {
      const shard = shattered(f2(at.add(ink.w)));
      const to = shard.heart;
      const off = f3(
        select(isTop, vec3(to.x, 0, to.y), select(isEnd, vec3(0, to.y, to.x), vec3(to, 0))),
      );
      const inward = f3(spun(laid, off));
      const luck = f1(shard.own.x.sub(0.5));
      Discard(shed(peep.kept(f3(positionWorld.add(inward)), luck), shard));
      const front = bitten(state, lot, f3(homeAt.add(inward)), 0).add(luck.mul(1.2));
      Discard(front.lessThan(0.15) as unknown as Parameters<typeof Discard>[0]);
    }

    const streak = f1(
      smoothstep(0.42, 0.72, run.w)
        .mul(smoothstep(3, 0, wide.y.sub(p.y)))
        .mul(side),
    );
    const grime = f3(
      ink.xyz.mul(cloud.x.sub(0.5).mul(0.3).add(1)).mul(close.w.sub(0.5).mul(0.16).add(1)).toVar(),
    );
    paint.color.assign(mix(grime, grime.mul(vec3(0.42, 0.39, 0.35)), streak.mul(0.55)));
    paint.color.assign(mix(paint.color, ink.xyz.mul(1.25).add(0.05), rim.mul(0.35)));
    paint.rough.assign(0.82);
    paint.metal.assign(0);
    paint.glow.assign(vec3(0));
    paint.ao.assign(more.x);
    paint.sun.assign(1);
    paint.normal.assign(outward);

    If(is("metal"), () => {
      paint.rough.assign(close.w.mul(0.2).add(0.32));
      paint.metal.assign(0.55);
    });
    If(is("bars"), () => {
      const gap = float(1).sub(lines(at.x, 0.13, 0.05, fine));
      const top = step(p.y, wide.y.sub(0.07)).mul(step(0.06, p.y));
      const hollow = f1(gap.mul(top).mul(side));
      paint.color.assign(mix(ink.xyz, vec3(0.05, 0.05, 0.048), hollow));
      paint.rough.assign(mix(float(0.45), float(0.9), hollow));
      paint.metal.assign(hollow.oneMinus().mul(0.4));
    });
    If(is("frost"), () => {
      const post = lines(at.x, 1.25, 0.05, fine);
      const rail = max(step(wide.y.sub(0.07), p.y), step(p.y, 0.06));
      const frame = f1(max(post, rail).min(1));
      paint.color.assign(
        mix(ink.xyz.mul(close.x.mul(0.06).add(0.95)), vec3(0.5, 0.5, 0.49), frame),
      );
      paint.rough.assign(mix(float(0.24), float(0.4), frame));
      paint.metal.assign(frame.mul(0.5));
    });
    If(is("tank"), () => {
      const cell = f2(fract(at).sub(0.5));
      const seam = max(
        lines(at.x.add(0.5) as F1, 1, 0.05, fine),
        lines(at.y.add(0.5) as F1, 1, 0.05, fine),
      );
      const swell = smoothstep(0.36, 0.3, max(abs(cell.x), abs(cell.y)));
      paint.color.assign(paint.color.mul(seam.mul(-0.4).add(1)).mul(swell.mul(0.08).add(0.96)));
      paint.rough.assign(0.5);
    });
    If(is("louver"), () => {
      const blade = lines(p.y, 0.24, 0.11, fine);
      paint.color.assign(mix(paint.color, vec3(0.035), blade.mul(side).mul(0.85)));
      paint.rough.assign(0.5);
      paint.metal.assign(0.35);
    });
    If(is("sign"), () => {
      const face = f1(either(isTop, 0, step(abs(facing.x.abs().sub(step(span.x, span.z))), 0.5)));
      const worn = cloud.x.mul(0.24).add(0.8);
      paint.color.assign(mix(ink.xyz, drawn.mul(worn).mul(0.86), face));
      paint.color.assign(mix(paint.color, paint.color.mul(vec3(0.5, 0.46, 0.41)), streak.mul(0.3)));
      paint.rough.assign(0.42);
      const spell = hash(floor(time.mul(11)).add(ink.w.mul(17)));
      const flicker = mix(float(1), step(0.35, spell).mul(spell), more.z);
      paint.glow.assign(drawn.mul(face).mul(lamps).mul(more.y).mul(flicker).mul(1.7));
    });
    If(is("slab"), () => {
      const under = f1(either(facing.y.lessThan(-0.5), 1, 0));
      paint.color.assign(mix(paint.color, paint.color.mul(0.8), under));
      paint.ao.assign(more.x.mul(mix(float(1), float(0.55), under)));
    });
    If(is("ribbed"), () => {
      const wave = sin(at.x.mul(20)).mul(smoothstep(0.16, 0.05, fine));
      paint.color.assign(paint.color.mul(wave.mul(0.14).add(0.95)));
      paint.rough.assign(0.8);
      paint.metal.assign(0.05);
    });
    If(is("block"), () => {
      const course = floor(p.y.div(0.2));
      const joint = max(
        lines(p.y, 0.2, 0.012, fine),
        lines(f1(p.x.add(course.mul(0.2))), 0.4, 0.012, fine),
      );
      const each = hash(
        floor(p.x.add(course.mul(0.2)).div(0.4))
          .add(course.mul(57))
          .add(900),
      );
      paint.color.assign(paint.color.mul(each.mul(0.16).add(0.88)).mul(joint.mul(-0.4).add(1)));
      paint.rough.assign(0.95);
    });
    If(is("leaf"), () => {
      const clump = close.w.mul(0.7).add(close.x.mul(0.5));
      paint.color.assign(ink.xyz.mul(clump.mul(clump).mul(1.9).add(0.25)));
      paint.normal.assign(
        outward
          .add(vec3(close.x.sub(0.5), close.w.sub(0.3), close.y.sub(0.5)).mul(1.5))
          .normalize(),
      );
      paint.rough.assign(0.85);
    });
    If(is("wood"), () => {
      const plank = lines(p.y, 0.14, 0.012, fine);
      paint.color.assign(paint.color.mul(run.x.mul(0.5).add(0.72)).mul(plank.mul(-0.5).add(1)));
    });
    If(is("lamp"), () => {
      paint.glow.assign(ink.xyz.mul(lamps).mul(more.y));
      paint.rough.assign(0.3);
    });
    If(is("stripe"), () => {
      const band = step(0.5, fract(at.x.add(at.y).mul(1.6)));
      paint.color.assign(mix(ink.xyz, vec3(0.03), band));
      paint.rough.assign(0.6);
    });
    If(is("gravel"), () => {
      const sleeper = lines(at.x, 0.62, 0.22, fine).mul(step(abs(abs(at.y).sub(1.9)), 1.05));
      const stone = grime.mul(close.w.mul(1.3).add(0.35));
      paint.color.assign(either3(isTop, mix(stone, vec3(0.42, 0.4, 0.36), sleeper), grime));
      paint.rough.assign(0.97);
    });
    If(is("cloth"), () => {
      const fold = sin(at.x.mul(9).add(cloud.x.mul(8)));
      const band = step(0.55, fract(at.x.mul(3.1).add(ink.w)));
      paint.color.assign(
        mix(ink.xyz, vec3(0.72, 0.7, 0.65), band.mul(0.7)).mul(fold.mul(0.09).add(0.93)),
      );
      paint.normal.assign(outward.add(vec3(fold.mul(0.16), 0, fold.mul(0.1))).normalize());
      paint.rough.assign(0.95);
    });
    If(is("kawara"), () => {
      const wave = sin(at.x.mul(21)).mul(smoothstep(0.16, 0.05, fine));
      const course = lines(at.y, 0.24, 0.03, fine);
      paint.color.assign(paint.color.mul(wave.mul(0.16).add(0.95)).mul(course.mul(-0.4).add(1)));
      paint.rough.assign(0.5);
    });
  });
  m.positionNode = posed.at;
  return m;
}
