import { Group, Vector3 } from "three/webgpu";
import type { Object3D, WebGPURenderer } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import { LOTS, diceOf } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import { beyond } from "./beyond.ts";
import { Falls } from "./falls.ts";
import { streets } from "./ground.ts";
import { Openness } from "./openness.ts";
import { Show } from "./show.ts";
import { openSigns } from "./signs.ts";
import { LotState } from "./state.ts";
import { Peep } from "./tear.ts";
import { built } from "./town.ts";

const NEAR = 5;
const RUIN = 1.6;
const OUT = 60;

const struckAt = ({ x, z, w, d }: Lot, px: number, pz: number, c: number, s: number) => {
  const from = { x: px - c * OUT - x, z: pz - s * OUT - z };
  const enter = (at: number, way: number, half: number) =>
    Math.abs(way) < 0.02 ? -1e6 : (-Math.sign(way) * half - at) / way;
  const t = Math.max(enter(from.x, c, w / 2), enter(from.z, s, d / 2));
  const inside = (value: number, half: number) => Math.min(half, Math.max(-half, value));
  return { x: x + inside(from.x + c * t, w / 2), z: z + inside(from.z + s * t, d / 2) };
};

export class City {
  readonly object: Object3D = new Group();
  readonly #effects: Effects;
  readonly #state: LotState;
  readonly #peep: Peep;
  readonly #falls: Falls;
  readonly #show: Show;
  readonly #open = new Openness();
  readonly #dice = diceOf(77);
  readonly #seenFrom = new Vector3(0, -1e6, 0);
  #left = new Uint8Array(LOTS.length).fill(255);
  #cut: ReadonlySet<number> = new Set();
  #stale = true;

  private constructor(
    effects: Effects,
    { state, peep, falls, show }: { state: LotState; peep: Peep; falls: Falls; show: Show },
  ) {
    this.#effects = effects;
    this.#state = state;
    this.#peep = peep;
    this.#falls = falls;
    this.#show = show;
    this.object.add(show.object, streets(this.#open), beyond());
    this.sync(this.#left);
  }

  static async open(_renderer: WebGPURenderer, effects: Effects): Promise<City> {
    const [state, peep] = [new LotState(), new Peep()];
    const falls = new Falls(state, effects, (x, z, y, size, except) => {
      const lot = LOTS.find(
        (each) =>
          each.id !== except &&
          each.kind !== "rail" &&
          Math.abs(each.x - x) < each.w / 2 &&
          Math.abs(each.z - z) < each.d / 2,
      );
      if (lot && !falls.has(lot.id)) state.bore(lot.id, { x, y: Math.min(lot.h, y + 6), z, size });
    });
    const show = await Show.open(built(), await openSigns(), state, peep, falls);
    return new City(effects, { state, peep, falls, show });
  }

  sync(town: Uint8Array): void {
    this.#left = town.slice();
    this.#falls.clear();
    for (const lot of LOTS) {
      this.#state.rest(lot.id);
      if (town[lot.id] === 0) this.#falls.settle(lot.id);
      else if (town[lot.id]! < 255) this.#hurt(lot, 1 - town[lot.id]! / 255);
    }
    this.#open.reset((lot) => (town[lot.id]! > 0 ? lot.h : RUIN));
    this.#stale = true;
  }

  #hurt(lot: Lot, share: number): void {
    const dice = diceOf(lot.id * 53 + 5);
    for (let n = 0; n < Math.ceil(share * 4); n++) {
      const turn = dice.between(0, Math.PI * 2);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const at = struckAt(lot, lot.x, lot.z, c, s);
      this.#state.bore(lot.id, { ...at, y: this.#levelOf(lot), size: dice.between(3, 5) });
    }
  }

  #levelOf({ h, kind }: Lot): number {
    if (kind === "rail") return 8.5;
    return Math.min(h * 0.74, this.#dice.between(9, 17));
  }

  crack(id: number, x: number, z: number, face: number, power: number): void {
    const lot = LOTS[id]!;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const at = { ...struckAt(lot, x, z, c, s), y: this.#levelOf(lot) };
    const size = Math.min(6.4, 2.5 + power * 0.022);
    if (lot.kind !== "gas")
      this.#state.bore(id, { x: at.x + c * 0.5, y: at.y, z: at.z + s * 0.5, size });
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
    this.#open.fell(lot, RUIN, 9);
    this.#stale = true;
  }

  clear(eye: Vector3, subject: Vector3, wide: number): void {
    this.#peep.aim(eye, subject, wide);
    const cut = new Set<number>();
    for (const { id, kind, x, z, w, d, h } of LOTS)
      if (kind !== "rail" && this.#left[id]! > 0 && this.#peep.meets(x, z, h, Math.hypot(w, d) / 2))
        cut.add(id);
    if (cut.size !== this.#cut.size || [...cut].some((id) => !this.#cut.has(id)))
      this.#stale = true;
    this.#cut = cut;
  }

  step(secs: number, eye: Vector3): void {
    if (this.#falls.step(secs)) this.#stale = true;
    if (!this.#stale && eye.distanceTo(this.#seenFrom) < NEAR) return;
    this.#stale = false;
    this.#seenFrom.copy(eye);
    this.#show.gather(eye, this.#cut);
  }
}
