import { actionOf } from "#/heroes/index.ts";
import { clamp, wrapTurn } from "#/math.ts";
import { idle, KEY, MARK } from "#/rules/index.ts";
import type { HeroState, Intent, Slot, Snapshot } from "#/rules/index.ts";
import { Desk } from "./desk.ts";
import { Pad } from "./pad.ts";
import { Touch } from "./touch.ts";
import type { Drag } from "./touch.ts";

export type Device = "desk" | "touch" | "pad";

export interface View {
  readonly turn: number;
  swing(turn: number, tilt: number, hold: number): void;
}

interface Aimed {
  face: number;
  reach: number;
}

const LEAN = 14;
const NARROW = 0.7;
const HOLD = { desk: 1, touch: 1.4, pad: 1.4 } as const;

export class Pilot {
  readonly touch: Touch;
  readonly #desk: Desk;
  readonly #pad = new Pad();
  readonly #view: View;
  #pushed: ReturnType<Pad["read"]>;
  #seen: Snapshot | undefined;
  #me: HeroState | undefined;

  constructor(surface: HTMLElement, buttons: ReadonlyMap<Slot, HTMLElement>, view: View) {
    this.#view = view;
    this.#desk = new Desk(surface);
    this.touch = new Touch(buttons);
  }

  get device(): Device {
    const desk = this.#desk.used;
    const touch = this.touch.used;
    const pad = this.#pad.used;
    if (touch === 0 && desk === 0 && pad === 0)
      return matchMedia("(pointer: coarse)").matches ? "touch" : "desk";
    return touch >= desk && touch >= pad ? "touch" : pad > desk ? "pad" : "desk";
  }

  see(seen: Snapshot, me: HeroState): void {
    this.#seen = seen;
    this.#me = me;
  }

  look(secs: number): void {
    this.#pushed = this.#pad.read(secs);
    const { device } = this;
    const { x, y } =
      device === "touch"
        ? this.touch.look()
        : device === "pad"
          ? this.#pushed!.look
          : this.#desk.look();
    if (x || y || (device === "desk" && this.#desk.locked)) this.#view.swing(x, y, HOLD[device]);
  }

  drop(): void {
    this.#desk.drop();
    this.touch.drop();
  }

  #world(way: Drag): { x: number; z: number } {
    const cos = Math.cos(this.#view.turn);
    const sin = Math.sin(this.#view.turn);
    return { x: way.y * cos - way.x * sin, z: way.y * sin + way.x * cos };
  }

  #nearest(reach: number, toward?: number): Aimed | undefined {
    const me = this.#me!;
    let best: Aimed | undefined;
    let least = reach;
    const weigh = (x: number, z: number) => {
      const far = Math.hypot(x - me.x, z - me.z);
      const face = Math.atan2(z - me.z, x - me.x);
      if (far >= least) return;
      if (toward !== undefined && Math.abs(wrapTurn(face - toward)) > NARROW) return;
      least = far;
      best = { face, reach: far };
    };
    const { heroes, mobs, posts } = this.#seen!;
    for (const hero of heroes)
      if (hero.side !== me.side && hero.out <= 0 && !(hero.marks & MARK.safe))
        weigh(hero.x, hero.z);
    if (best) return best;
    for (const mob of mobs) if (mob.side !== me.side) weigh(mob.x, mob.z);
    for (const post of posts)
      if (post.side !== me.side && post.hp > 0 && !post.shut) weigh(post.x, post.z);
    return best;
  }

  #aimed(slot: Slot, drag: Drag | undefined, push: { x: number; z: number }): Aimed {
    const me = this.#me!;
    const move = actionOf(me.hero, slot, me.step);
    if (drag) {
      const way = this.#world(drag);
      return {
        face: Math.atan2(way.z, way.x),
        reach: Math.hypot(drag.x, drag.y) * move.reach,
      };
    }
    const found = this.#nearest(move.reach + LEAN);
    if (found) return found;
    const face = push.x || push.z ? Math.atan2(push.z, push.x) : me.face;
    return { face, reach: move.reach * 0.7 };
  }

  sample(): Intent {
    const intent = idle();
    if (!this.#me || !this.#seen) return intent;
    const { device } = this;
    const way = this.#world(
      device === "touch"
        ? this.touch.push()
        : device === "pad"
          ? (this.#pushed?.push ?? { x: 0, y: 0 })
          : this.#desk.push(),
    );
    intent.moveX = clamp(way.x, -1, 1);
    intent.moveZ = clamp(way.z, -1, 1);
    if (device === "touch") return this.#byTouch(intent, way);
    const slots = device === "pad" ? this.#pushed!.slots : this.#desk.take();
    for (const slot of slots) intent.keys |= KEY[slot];
    const steady = device === "pad" || this.#desk.locked;
    const slot = [...slots].find((each) => each !== "attack") ?? "attack";
    const { turn } = this.#view;
    const move = actionOf(this.#me.hero, slot, this.#me.step);
    const aimed = steady
      ? (this.#nearest(move.reach + LEAN, turn) ?? { face: turn, reach: move.reach * 0.7 })
      : this.#aimed(slot, undefined, way);
    intent.aim = aimed.face;
    intent.reach = Math.min(79, aimed.reach);
    return intent;
  }

  #byTouch(intent: Intent, way: { x: number; z: number }): Intent {
    const pressed = this.touch.take() ?? this.touch.attacking();
    if (!pressed) return intent;
    const { face, reach } = this.#aimed(pressed.slot, pressed.drag, way);
    intent.aim = face;
    intent.reach = Math.min(79, reach);
    intent.keys |= KEY[pressed.slot];
    return intent;
  }

  close(): void {
    this.#desk.close();
    this.touch.close();
  }
}
