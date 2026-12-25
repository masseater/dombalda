import { clamp } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import { DONENESS, MARK } from "#/rules/index.ts";
import type { Rig } from "./rig.ts";
import type { Tray } from "./tray.ts";

const SIMMER = { idle: 0.055, cooking: 0.125, under: 0.03, shime: 1.4 };
const SCORCH = { from: DONENESS.prime + 6, near: 0.09, burnt: 0.25 };
const EASE = 0.25;

export class Stove {
  readonly #rig: Rig;
  readonly #tray: Tray;
  #simmer: GainNode | undefined;
  #scorch: GainNode | undefined;
  #done = 0;
  #rising = 0;

  constructor(rig: Rig, tray: Tray) {
    this.#rig = rig;
    this.#tray = tray;
  }

  tend({ me, flow }: Scene): void {
    this.#simmer ??= this.#tray.loop("simmer");
    this.#scorch ??= this.#tray.loop("scorch");
    const done = me?.done ?? 0;
    if (done !== this.#done) this.#rising = done > this.#done ? 1 : 0;
    this.#done = done;
    const fire = flow.phase === "shime" ? SIMMER.shime : 1;
    const under = me && (me.marks & MARK.dive || me.hp <= 0);
    const heat = under ? SIMMER.under : this.#rising > 0 ? SIMMER.cooking : SIMMER.idle;
    this.#turn(this.#simmer, heat * fire);
    const close = clamp((done - SCORCH.from) / (DONENESS.over - SCORCH.from), 0, 1);
    this.#turn(this.#scorch, done >= DONENESS.over ? SCORCH.burnt : close ** 2 * SCORCH.near);
  }

  off(): void {
    this.#turn(this.#simmer, 0);
    this.#turn(this.#scorch, 0);
  }

  #turn(flame: GainNode | undefined, level: number): void {
    flame?.gain.setTargetAtTime(level, this.#rig.context.currentTime, EASE);
  }
}
