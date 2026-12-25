import {
  If,
  attribute,
  floor,
  int,
  ivec2,
  mod,
  normalGeometry,
  positionGeometry,
  textureLoad,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import {
  BoxGeometry,
  DataTexture,
  FloatType,
  NearestFilter,
  Quaternion,
  RGBAFormat,
  Vector3,
} from "three/webgpu";
import type { Mesh } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import { f1, f2, f3, f4 } from "#/render/index.ts";
import type { F4 } from "#/render/index.ts";
import { diceOf } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import { freshPaint } from "./facade.ts";
import type { Facade } from "./facade.ts";
import type { Lit } from "./lamplight.ts";
import { FINISH_STEP } from "./panel.ts";
import type { Panel, PanelTable } from "./panel.ts";
import type { Group, Hole } from "./state.ts";
import { Sheet } from "./table.ts";
import { rubbleTone } from "./tear.ts";
import { num, spun } from "./tsl.ts";
import { flat, painted } from "./walls.ts";
import type { Yard } from "./yard.ts";

const MOST = 160;
const ROWS = 3;
const THICK = 0.34;
const GRAVITY = 25;
const STAY = 9;
const FACE_UP = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const UP = new Vector3(0, 1, 0);

interface Slab {
  panel: number;
  spot: readonly [u: number, v: number, wide: number, high: number];
  at: Vector3;
  go: Vector3;
  turn: Quaternion;
  axis: Vector3;
  rate: number;
  age: number;
  bed: Quaternion | null;
}

interface Torn {
  panel: Panel;
  id: number;
  u: number;
  v: number;
}

const spinning = new Quaternion();

export class Slabs {
  readonly mesh: Mesh;
  readonly #sheet: Sheet;
  readonly #panels: readonly Panel[];
  readonly #yards: readonly Yard[];
  readonly #dice = diceOf(3131);
  readonly #data = new Float32Array(MOST * ROWS * 4);
  readonly #texture = new DataTexture(this.#data, MOST * ROWS, 1, RGBAFormat, FloatType);
  #slabs: Slab[] = [];

  constructor(
    panels: readonly Panel[],
    yards: readonly Yard[],
    { table, facade, lit }: { table: PanelTable; facade: Facade; lit: Lit },
  ) {
    this.#panels = panels;
    this.#yards = yards;
    this.#texture.magFilter = this.#texture.minFilter = NearestFilter;
    this.#sheet = new Sheet(new BoxGeometry(1, 1, 1), this.#material(table, facade, lit), MOST);
    this.mesh = this.#sheet.mesh;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }

  #material(table: PanelTable, facade: Facade, lit: Lit) {
    const slot = int(f1(attribute("aWho", "float"))).mul(ROWS);
    const read = (n: number): F4 =>
      f4(f4(textureLoad(this.#texture, ivec2(slot.add(n), 0))).toVar());
    const [place, turned, spot] = [read(0), read(1), read(2)];
    const panel = table.read(f1(place.w));
    const own = f3(positionGeometry.mul(vec3(spot.zw, THICK)));
    const uv = f2(varying(spot.xy.add(positionGeometry.xy.mul(spot.zw))));
    const facing = f3(varying(normalGeometry));
    const [size, look, wall, trim, turn, home] = [
      panel.size,
      panel.look,
      panel.wall,
      panel.trim,
      turned,
      panel.at,
    ].map((row) => flat(row)) as [F4, F4, F4, F4, F4, F4];
    const paint = freshPaint();
    const m = painted(paint, lit, () => {
      const kind = f1(floor(look.z.add(0.5)));
      facade(
        {
          p: uv,
          size,
          style: f1(mod(kind, FINISH_STEP)),
          finish: f1(floor(kind.div(FINISH_STEP))),
          seed: f1(look.w),
          wall: f3(wall.xyz),
          trim: f3(trim.xyz),
          shade: num(0),
          turn,
          homeY: f1(home.y.add(uv.y)),
        },
        paint,
      );
      If(facing.z.lessThan(0.5), () => {
        paint.color.assign(rubbleTone(f2(uv.add(vec2(facing.x, facing.y).mul(3)))));
        paint.normal.assign(spun(turn, facing));
        paint.rough.assign(0.95);
        paint.metal.assign(0);
        paint.glow.assign(vec3(0));
        paint.ao.assign(0.8);
        paint.sun.assign(1);
      });
    });
    m.positionNode = place.xyz.add(spun(turned, own));
    return m;
  }

  clear(): void {
    this.#slabs = [];
    this.#sheet.show([]);
  }

  shed(lot: Lot, groups: readonly [Group, Group], breakAt: number, count: number): void {
    const walls = this.#yards[lot.id]!.walls.filter(({ bulk }) => bulk > 3);
    if (!walls.length) return;
    for (let n = 0; n < count; n++) {
      const { id } = this.#dice.pick(walls);
      const panel = this.#panels[id]!;
      const [u, v] = [this.#dice.next() * panel.wide, this.#dice.next() * panel.high];
      const home = new Vector3(u, v, 0).applyQuaternion(panel.turn).add(panel.at);
      if (home.y < 1.5) continue;
      const { at, turn, squash } = groups[home.y > breakAt ? 1 : 0];
      home.set(home.x - lot.x, home.y * squash, home.z - lot.z);
      home.applyQuaternion(turn).add(at);
      if (home.y > 0.6) this.#throw({ panel, id, u, v }, home, turn, 1);
    }
  }

  knock(lot: Lot, hole: Hole, count: number): void {
    const near: Torn[] = [];
    for (const { id } of this.#yards[lot.id]!.walls) {
      const panel = this.#panels[id]!;
      const own = new Vector3(hole.x, hole.y, hole.z)
        .sub(panel.at)
        .applyQuaternion(panel.turn.clone().invert());
      const inside = own.x > 0 && own.x < panel.wide && own.y > 0 && own.y < panel.high;
      if (inside && Math.abs(own.z) < 2.5) near.push({ panel, id, u: own.x, v: own.y });
    }
    if (!near.length) return;
    const still = new Quaternion();
    for (let n = 0; n < count; n++) {
      const torn = this.#dice.pick(near);
      const off = (): number => this.#dice.between(-0.7, 0.7) * hole.size;
      const { panel } = torn;
      const u = Math.min(panel.wide - 0.5, Math.max(0.5, torn.u + off()));
      const v = Math.min(panel.high - 0.5, Math.max(0.5, torn.v + off()));
      const at = new Vector3(u, v, 0.4).applyQuaternion(panel.turn).add(panel.at);
      this.#throw({ ...torn, u, v }, at, still, 1.5);
    }
  }

  #throw({ panel, id, u, v }: Torn, at: Vector3, moved: Quaternion, power: number): void {
    const dice = this.#dice;
    const turn = moved.clone().multiply(panel.turn);
    const out = new Vector3(0, 0, 1).applyQuaternion(turn);
    const go = out.multiplyScalar(dice.between(4, 11) * power);
    go.x += dice.between(-3, 3);
    go.y += dice.between(1, 8);
    go.z += dice.between(-3, 3);
    const wide = Math.min(panel.wide, dice.between(1.4, 4.4));
    const high = Math.min(panel.high, dice.between(1.2, 3.8));
    this.#slabs.push({
      panel: id,
      spot: [u, v, wide, high],
      at,
      go,
      turn,
      axis: new Vector3(dice.between(-1, 1), dice.between(-0.4, 0.4), dice.between(-1, 1))
        .normalize()
        .applyQuaternion(turn),
      rate: dice.between(1, 4.5),
      age: 0,
      bed: null,
    });
    if (this.#slabs.length > MOST) this.#slabs.shift();
  }

  step(secs: number, effects: Effects): void {
    if (!this.#slabs.length) return;
    for (const slab of this.#slabs) this.#move(slab, secs);
    this.#slabs = this.#slabs.filter(({ at }) => at.y > -0.5);
    this.#slabs.forEach(({ at, panel, turn, spot }, n) => {
      const [u, v, wide, high] = spot;
      const left = effects.shown(at.x, at.y, at.z);
      const seen = [u, v, wide * left, high * left];
      this.#data.set(
        [at.x, at.y, at.z, panel, turn.x, turn.y, turn.z, turn.w, ...seen],
        n * ROWS * 4,
      );
    });
    this.#texture.needsUpdate = true;
    this.#sheet.show(this.#slabs.map((_, n) => n));
  }

  #move(slab: Slab, secs: number): void {
    const { at, go, turn, axis, bed } = slab;
    slab.age += secs;
    if (bed) {
      turn.slerp(bed, Math.min(1, secs * 9));
      at.y += (0.2 - at.y) * Math.min(1, secs * 9);
      if (slab.age > STAY) at.y = 0.2 - (slab.age - STAY) * 0.5;
      return;
    }
    go.y -= GRAVITY * secs;
    at.addScaledVector(go, secs);
    turn.premultiply(spinning.setFromAxisAngle(axis, slab.rate * secs));
    if (at.y > 0.7) return;
    at.y = 0.7;
    if (go.y > -9) {
      const yaw = spinning.setFromAxisAngle(UP, this.#dice.between(0, 6.28));
      const over = new Vector3(0, 0, 1).applyQuaternion(turn).y < 0;
      slab.bed = yaw.clone().multiply(FACE_UP);
      if (over) slab.bed.multiply(new Quaternion().setFromAxisAngle(UP, Math.PI));
      return;
    }
    go.set(go.x * 0.55, go.y * -0.24, go.z * 0.55);
    slab.rate *= 0.6;
  }
}
