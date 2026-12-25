import { clamp, gap } from "#/math.ts";
import { actionOf } from "#/heroes/index.ts";
import type { Scene } from "#/play/index.ts";
import { CALL_EVERY, idle, KEY, MARK } from "#/rules/index.ts";
import type { Intent, Slot } from "#/rules/index.ts";
import { Desk } from "./desk.ts";
import { Pad } from "./pad.ts";
import { Touch } from "./touch.ts";
import type { Drag } from "./touch.ts";

export type Device = "desk" | "touch" | "pad";

interface View {
  readonly turn: number;
  ground(px: number, py: number): { x: number; z: number };
}

interface Aimed {
  slot: Slot;
  face: number;
  reach: number;
}

const ORDER: readonly Slot[] = ["dive", "ult", "a", "b"];
const LEAN = 2.5;

export class Pilot {
  readonly touch = new Touch();
  readonly #desk: Desk;
  readonly #pad = new Pad();
  readonly #view: View;
  readonly #rest: () => void;
  #scene: Scene | undefined;
  #pick = 0;
  #called = 0;
  auto = false;

  constructor(surface: HTMLElement, view: View, rest: () => void) {
    this.#view = view;
    this.#rest = rest;
    this.#desk = new Desk(surface, rest);
  }

  get device(): Device {
    const desk = this.#desk.used;
    const touch = this.touch.used;
    const pad = this.#pad.used;
    if (touch === 0 && desk === 0 && pad === 0)
      return matchMedia("(pointer: coarse)").matches ? "touch" : "desk";
    return touch >= desk && touch >= pad ? "touch" : pad > desk ? "pad" : "desk";
  }

  get aim(): Aimed | undefined {
    if (this.device !== "touch" || !this.#scene?.me) return undefined;
    const holding = this.touch.holding();
    return holding && this.#aimed(holding.slot, holding.drag);
  }

  get eager(): boolean {
    return this.#desk.eager || this.touch.eager;
  }

  see(scene: Scene): void {
    this.#scene = scene;
  }

  pick(choice: number): void {
    this.#pick = choice;
  }

  drop(): void {
    this.#desk.drop();
    this.touch.drop();
  }

  #world(way: Drag): { x: number; z: number } {
    const cos = Math.cos(this.#view.turn);
    const sin = Math.sin(this.#view.turn);
    return { x: way.x * cos + way.y * sin, z: way.x * sin - way.y * cos };
  }

  #nearest(reach: number): { face: number; reach: number } | undefined {
    const scene = this.#scene;
    const me = scene?.me;
    if (!scene || !me) return undefined;
    let best: { x: number; z: number } | undefined;
    let least = reach;
    const weigh = (x: number, z: number, bias: number) => {
      const far = gap(x, z, me.x, me.z) + bias;
      if (far >= least) return;
      least = far;
      best = { x, z };
    };
    for (const hero of scene.heroes)
      if (hero.side !== me.side && hero.out <= 0 && !(hero.marks & (MARK.dive | MARK.unseen)))
        weigh(hero.x, hero.z, -LEAN);
    for (const mob of scene.mobs) if (mob.side !== me.side) weigh(mob.x, mob.z, 0);
    for (const post of scene.posts)
      if (post.side !== me.side && post.hp > 0 && !post.shut) weigh(post.x, post.z, 0.5);
    if (!best) return undefined;
    return {
      face: Math.atan2(best.z - me.z, best.x - me.x),
      reach: gap(best.x, best.z, me.x, me.z),
    };
  }

  #aimed(slot: Slot, drag: Drag | undefined): Aimed {
    const me = this.#scene!.me!;
    const move = actionOf(me.hero, slot, me.step);
    if (drag) {
      const way = this.#world(drag);
      return {
        slot,
        face: Math.atan2(way.z, way.x),
        reach: Math.hypot(drag.x, drag.y) * move.reach,
      };
    }
    const found = this.#nearest(move.reach + LEAN);
    return found ? { slot, ...found } : { slot, face: me.face, reach: move.reach * 0.7 };
  }

  sample(): Intent {
    const me = this.#scene?.me;
    const intent = idle();
    const pad = this.#pad.read();
    if (pad?.rest) this.#rest();
    if (!me) return intent;
    const desk = this.#desk.take();
    const device = this.device;
    const way = this.#world(
      device === "touch" ? this.touch.push() : device === "pad" ? pad!.push : this.#desk.push(),
    );
    intent.moveX = clamp(way.x, -1, 1);
    intent.moveZ = clamp(way.z, -1, 1);
    const offered = me.offer1 !== "none";
    intent.pick = this.#pick || (offered ? desk.pick || (pad?.pick ?? 0) : 0);
    this.#pick = 0;
    this.#shout(intent, desk.call, offered ? "none" : (pad?.call ?? "none"));
    if (device === "touch") {
      this.#byTouch(intent);
      return intent;
    }
    const slots = device === "pad" ? pad!.slots : desk.slots;
    if (device === "desk") {
      const spot = this.#view.ground(this.#desk.mouse.x, this.#desk.mouse.y);
      intent.aim = Math.atan2(spot.z - me.z, spot.x - me.x);
      intent.reach = Math.min(60, gap(spot.x, spot.z, me.x, me.z));
    } else {
      const aim = pad!.aim;
      const slot = ORDER.find((each) => slots.has(each)) ?? "attack";
      const aimed = this.#aimed(slot, aim.x || aim.y ? aim : undefined);
      intent.aim = aimed.face;
      intent.reach = aimed.reach;
    }
    for (const slot of slots) intent.keys |= KEY[slot];
    if (device === "pad" && slots.size === 0) this.#swing(intent);
    return intent;
  }

  #shout(intent: Intent, ...calls: readonly Intent["call"][]): void {
    const call = [this.touch.called(), ...calls].find((each) => each !== "none");
    const now = performance.now();
    if (!call || now - this.#called < CALL_EVERY * 1000) return;
    this.#called = now;
    intent.call = call;
  }

  #swing(intent: Intent): void {
    if (!this.auto || intent.moveX || intent.moveZ) return;
    const me = this.#scene!.me!;
    const found = this.#nearest(actionOf(me.hero, "attack", me.step).reach);
    if (!found) return;
    intent.aim = found.face;
    intent.reach = found.reach;
    intent.keys |= KEY.attack;
  }

  #byTouch(intent: Intent): void {
    const fired = this.touch.take();
    if (fired) {
      const aimed = this.#aimed(fired.slot, fired.drag);
      intent.aim = aimed.face;
      intent.reach = aimed.reach;
      intent.keys |= KEY[fired.slot];
      return;
    }
    const attacking = this.touch.attacking();
    if (!attacking) {
      if (!this.touch.holding()) this.#swing(intent);
      return;
    }
    const aimed = this.#aimed("attack", attacking.drag);
    intent.aim = aimed.face;
    intent.reach = aimed.reach;
    intent.keys |= KEY.attack;
  }

  close(): void {
    this.#desk.close();
    this.touch.close();
  }
}
