import {
  abs,
  atan,
  float,
  fract,
  length,
  max,
  min,
  mix,
  positionGeometry,
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { actionOf } from "#/heroes/index.ts";
import { Batch, either, f1, f2, f3, grainTexture } from "#/render/index.ts";
import { FORMS, sizeOf } from "#/rules/index.ts";
import type { Area, HeroState, Side, Spot, ZoneState } from "#/rules/index.ts";

const MOST = 48;
const ABOVE = 0.32;
const FLAT = [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1];
const LOUD = new Set(["a", "b", "ult"]);

export class Marks {
  readonly #batch = new Batch(MOST, 3, FLAT, [0, 2, 1, 0, 3, 2], 4);
  readonly #own: Side;
  readonly #clock = uniform(0);

  constructor(own: Side) {
    this.#own = own;
    const { material } = this.#batch;
    const [where, span, tone] = [0, 1, 2].map((n) => this.#batch.row(n)) as [
      ReturnType<Batch["row"]>,
      ReturnType<Batch["row"]>,
      ReturnType<Batch["row"]>,
    ];
    const [size, wide, form, face] = [span.x, span.y, span.z, where.w];
    const lane = step(0.5, form).mul(step(form, 1.5));
    const rim = float(1.4);
    const corner = positionGeometry.xz;
    const along = mix(
      corner.x.mul(2).sub(1).mul(size.add(rim)),
      mix(rim.negate(), size.add(rim), corner.x),
      lane,
    );
    const across = corner.y
      .mul(2)
      .sub(1)
      .mul(mix(size, wide, lane).add(rim));
    const p = f2(varying(vec2(along, across)));
    const [c, s] = [face.cos(), face.sin()];
    material.positionNode = vec3(
      where.x.add(along.mul(c)).sub(across.mul(s)),
      where.y,
      where.z.add(along.mul(s)).add(across.mul(c)),
    );
    const out = length(p);
    const disc = out.sub(size);
    const road = max(max(p.x.negate(), p.x.sub(size)), abs(p.y).sub(wide));
    const fan = max(disc, abs(atan(p.y, p.x)).sub(wide).mul(max(out, 0.001)));
    const deep = f1(either(form.lessThan(0.5), disc, either(form.lessThan(1.5), road, fan)));
    const worn = texture(grainTexture(), p.mul(0.045)).w;
    const body = smoothstep(0.05, -0.05, deep);
    const edge = body.mul(smoothstep(-0.95, -0.8, deep));
    const slant = fract(p.x.add(p.y).mul(0.19).sub(this.#clock.mul(0.35)));
    const hatch = smoothstep(0.02, 0.06, slant).mul(smoothstep(0.36, 0.32, slant));
    const reach = f1(either(lane.greaterThan(0.5), p.x.div(size), out.div(size)));
    const full = smoothstep(tone.w.add(0.01), tone.w.sub(0.01), reach);
    const inner = hatch.mul(0.55).add(full.mul(0.42)).mul(span.w);
    const ink = min(max(edge, inner.mul(body)), 1).mul(
      smoothstep(0.2, 0.42, worn).mul(0.45).add(0.55),
    );
    material.colorNode = vec4(f3(tone.xyz).mul(ink), ink.mul(0.92));
  }

  get object() {
    return this.#batch.mesh;
  }

  begin(clock: number): void {
    this.#clock.value = clock;
    this.#batch.begin();
  }

  put({ form, size, wide, ahead = 0 }: Area, at: Spot, side: Side, share: number): void {
    const foe = side !== this.#own;
    const color = foe ? [1.9, 0.34, 0.05] : [0.5, 1.15, 0.95];
    this.#batch.put(
      [at.x + Math.cos(at.face) * ahead, ABOVE, at.z + Math.sin(at.face) * ahead, at.face],
      [size, wide, FORMS.indexOf(form), foe ? 1 : 0.25],
      [color[0]!, color[1]!, color[2]!, share],
    );
  }

  zone(zone: ZoneState, tick: number): void {
    if (zone.side === 2 || zone.arm === 0) return;
    const age = tick - zone.born;
    if (age > zone.arm) return;
    this.put(zone, zone, zone.side as Side, age / zone.arm);
  }

  windup(hero: HeroState): void {
    if (hero.out > 0 || hero.act === "none" || hero.act === "leap") return;
    if (!LOUD.has(hero.act) && hero.step < 2) return;
    const {
      windup,
      area,
      aim,
      hold = 0,
    } = actionOf(hero.hero, hero.act, hero.step, sizeOf(hero.mass));
    const flying = hero.act === "ult" && aim === "spot" ? hold : 0;
    if (!area || hero.since > windup + flying) return;
    const at = aim === "spot" ? { x: hero.aimX, z: hero.aimZ, face: hero.face } : hero;
    this.put(area, at, hero.side as Side, hero.since / (windup + flying));
  }

  end(): void {
    this.#batch.end();
  }
}
