import { Group, Vector3 } from "three/webgpu";
import type { Object3D, PerspectiveCamera, WebGPURenderer } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import { air } from "#/render/index.ts";
import type { Quality } from "#/render/index.ts";
import { LOTS, diceOf } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import { beyond } from "./beyond.ts";
import { Falls } from "./falls.ts";
import type { Echo } from "./falls.ts";
import { streets } from "./ground.ts";
import { Openness, burning } from "./openness.ts";
import { Show } from "./show.ts";
import { Sight } from "./sight.ts";
import { openSigns } from "./signs.ts";
import { LotState } from "./state.ts";
import { stencils } from "./stencils.ts";
import { Aisle } from "./tear.ts";
import { built } from "./town.ts";
import { Veils } from "./veils.ts";
import type { Body } from "./veils.ts";
import { ridges, yards } from "./yard.ts";

const RUIN = 1.6;
const OUT = 60;
const SMOLDER = 0.45;
const PLAIN = 27;
const BITE = { wide: 0.25, high: 0.6, deep: 0.3 } as const;

export interface Blow {
  x: number;
  z: number;
  face: number;
  power: number;
  tall: number;
  bitten: boolean;
}

const struckAt = ({ x, z, w, d }: Lot, px: number, pz: number, c: number, s: number) => {
  const from = { x: px - c * OUT - x, z: pz - s * OUT - z };
  const enter = (at: number, way: number, half: number) =>
    Math.abs(way) < 0.02 ? -1e6 : (-Math.sign(way) * half - at) / way;
  const t = Math.max(enter(from.x, c, w / 2), enter(from.z, s, d / 2));
  const inside = (value: number, half: number) => Math.min(half, Math.max(-half, value));
  return { x: x + inside(from.x + c * t, w / 2), z: z + inside(from.z + s * t, d / 2) };
};

interface Parts {
  state: LotState;
  aisle: Aisle;
  falls: Falls;
  veils: Veils;
  show: Show;
  open: Openness;
}

export class City {
  readonly object: Object3D = new Group();
  readonly #effects: Effects;
  readonly #state: LotState;
  readonly #aisle: Aisle;
  readonly #falls: Falls;
  readonly #veils: Veils;
  readonly #show: Show;
  readonly #open: Openness;
  readonly #dice = diceOf(77);
  readonly #sight = new Sight();
  #left = new Uint8Array(LOTS.length).fill(255);
  #bodies: readonly Body[] = [];
  #stale = true;
  #told = 0;

  private constructor(effects: Effects, { state, aisle, falls, veils, show, open }: Parts) {
    this.#open = open;
    this.#effects = effects;
    this.#state = state;
    this.#aisle = aisle;
    this.#falls = falls;
    this.#veils = veils;
    this.#show = show;
    this.object.add(show.object, streets(open), beyond());
    this.sync(this.#left);
  }

  static async open(
    _renderer: WebGPURenderer,
    effects: Effects,
    quality: Quality = "high",
  ): Promise<City> {
    const town = built();
    const [state, aisle, open] = [new LotState(town.storeys), new Aisle(), new Openness()];
    const grounds = yards(town);
    const struck: Echo["struck"] = (x, z, y, size, except) => {
      open.strew(x, z, size, size, size * 1.6, 0.62);
      open.dim(x, z);
      const lot = LOTS.find(
        (each) =>
          each.id !== except &&
          each.kind !== "rail" &&
          Math.abs(each.x - x) < each.w / 2 &&
          Math.abs(each.z - z) < each.d / 2,
      );
      if (lot && !falls.has(lot.id)) state.bore(lot.id, { x, y: Math.min(lot.h, y + 6), z, size });
    };
    const shed: Echo["shed"] = ({ lot, groups, breakAt }, count) =>
      show.slabs.shed(lot, groups, breakAt, count);
    const falls = new Falls(state, effects, { struck, shed }, ridges(grounds));
    const signs = await openSigns();
    const veils = new Veils(state, falls);
    const parts = { state, aisle, falls, veils, open };
    const show: Show = await Show.open({ town, yards: grounds, signs, quality, ...parts });
    const city = new City(effects, { ...parts, show });
    city.object.add(stencils(signs, open));
    return city;
  }

  sync(town: Uint8Array): void {
    this.#left = town.slice();
    this.#falls.clear();
    this.#veils.clear();
    this.#show.slabs.clear();
    for (const lot of LOTS) {
      this.#state.rest(lot.id);
      if (town[lot.id] === 0) this.#falls.settle(lot.id);
      else if (town[lot.id]! < 255) this.#hurt(lot, 1 - town[lot.id]! / 255);
    }
    this.#open.reset(
      (lot) => (town[lot.id]! > 0 ? lot.h : RUIN),
      (lot) => town[lot.id] === 0 && lot.kind !== "rail",
    );
    this.#stale = true;
  }

  #hurt(lot: Lot, share: number): void {
    const dice = diceOf(lot.id * 53 + 5);
    for (let n = 0; n < Math.ceil(share * 4); n++) {
      const turn = dice.between(0, Math.PI * 2);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const at = struckAt(lot, lot.x, lot.z, c, s);
      const y = this.#levelOf(lot, PLAIN);
      this.#state.bore(lot.id, { ...at, y, size: dice.between(3, 5) });
    }
  }

  #levelOf({ h, kind }: Lot, tall: number): number {
    if (kind === "rail") return 8.5;
    return Math.min(h * 0.74, tall * this.#dice.between(0.35, 0.65));
  }

  dim(x: number, z: number): void {
    this.#open.dim(x, z);
  }

  crack(id: number, { x, z, face, power, tall, bitten }: Blow): void {
    const lot = LOTS[id]!;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const size = tall * (bitten ? BITE.wide : 0.09 + 0.15 * Math.min(1, power / 200));
    const y = bitten ? Math.min(tall * BITE.high, lot.h - size * 0.25) : this.#levelOf(lot, tall);
    const at = { ...struckAt(lot, x, z, c, s), y };
    const deep = bitten ? size * BITE.deep : 0.5;
    const hole = { x: at.x + c * deep, y, z: at.z + s * deep, size };
    if (lot.kind !== "gas") this.#state.bore(id, hole);
    this.#show.slabs.knock(lot, hole, 2 + size * 0.8);
    this.#veils.strike(id);
    this.#stale = true;
    const way = { ...at, dirX: -c, dirY: 0.25, dirZ: -s };
    const e = this.#effects;
    e.rubble({ ...way, spread: 0.9, speed: 20, count: 10 + size * 3, size: 1.2 });
    e.puff({ ...at, size: size * 1.7, driftX: -c * 9, driftZ: -s * 9 });
    if (lot.kind === "rail" || lot.kind === "gas" || lot.kind === "depot")
      e.sparks({ ...way, spread: 1, speed: 34, count: 14, size: 1 });
    else e.glass({ ...way, spread: 1, speed: 19, count: 18 + size * 5, size: 0.9 });
  }

  crumble(id: number, face: number, _power: number): void {
    const lot = LOTS[id]!;
    this.#left[id] = 0;
    this.#falls.start(id, face);
    this.#open.fell(lot, RUIN);
    this.#stale = true;
  }

  clear(eye: Vector3, bodies: readonly Body[]): void {
    this.#bodies = bodies;
    this.#aisle.aim(eye, bodies);
  }

  #smolder(secs: number, eye: Vector3): void {
    this.#told += secs;
    if (this.#told < SMOLDER) return;
    this.#told = 0;
    const near = LOTS.filter(
      (lot) => this.#left[lot.id] === 0 && Math.hypot(lot.x - eye.x, lot.z - eye.z) < 190,
    );
    if (!near.length) return;
    const lot = this.#dice.pick(near);
    const at = { x: lot.x + this.#dice.between(-5, 5), z: lot.z + this.#dice.between(-5, 5) };
    if (burning(lot))
      this.#effects.puff({ ...at, y: 5, size: 5, driftY: 4, secs: 5, tone: "smoke" });
    else {
      const spit = { dirY: 1, spread: 0.9, speed: 13, count: 9, size: 1 };
      this.#effects.sparks({ ...at, y: 2.6, ...spit });
    }
  }

  step(secs: number, camera: PerspectiveCamera): void {
    this.#smolder(secs, camera.position);
    if (this.#falls.step(secs)) this.#stale = true;
    camera.updateMatrixWorld();
    if (this.#veils.step(secs, camera, this.#bodies)) this.#stale = true;
    this.#show.slabs.step(secs, this.#effects);
    if (!this.#stale && !this.#sight.moved(camera)) return;
    this.#stale = false;
    this.#sight.aim(camera, air.sun.value);
    this.#show.gather(this.#sight);
  }
}
