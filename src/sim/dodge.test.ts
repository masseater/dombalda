import { expect, test } from "vite-plus/test";
import { actionOf } from "#/heroes/index.ts";
import { BODY, FLOW_RULE, idle, KEY, TICKS, ticks } from "#/rules/index.ts";
import type { Cue, Intent, Slot } from "#/rules/index.ts";
import { Bout } from "./step.ts";

const APART = 34;

class Duel {
  readonly bout = new Bout({
    seed: 5,
    seats: [
      { side: 0, hero: "kaitai", human: true },
      { side: 1, hero: "futo", human: true },
    ],
  });
  readonly cues: Cue[] = [];
  readonly own;
  readonly foe;

  constructor() {
    const { world } = this.bout;
    this.pass(ticks(FLOW_RULE.ready));
    const [own, foe] = world.heroes;
    this.own = Object.assign(own!, { x: -APART / 2, z: 0, mass: 1000, cap: 1000 });
    this.foe = Object.assign(foe!, { x: APART / 2, z: 0, mass: 1000, cap: 1000, face: Math.PI });
    world.nextWave = Infinity;
  }

  pass(count: number, own: Partial<Intent> = {}, foe: Partial<Intent> = {}): void {
    for (let left = count; left > 0; left--) {
      this.bout.step([
        { ...idle(), aim: 0, ...own },
        { ...idle(), aim: Math.PI, reach: APART, ...foe },
      ]);
      this.cues.push(...this.bout.world.cues);
    }
  }

  met(slot: Slot, before: number): void {
    const { windup } = actionOf("futo", slot, 0);
    this.pass(1, {}, { keys: KEY[slot] });
    this.pass(ticks(windup) - before);
    this.pass(1, { keys: KEY.leap, moveZ: 1 });
    this.pass(before);
  }

  dodges() {
    return this.cues.filter(({ kind }) => kind === "dodge");
  }
}

test("溜めを見て、当たる瞬間に跳ぶと、つかみ投げをかわせる", () => {
  const duel = new Duel();
  duel.met("b", 3);
  duel.pass(ticks(1));
  expect(duel.dodges()).toEqual([expect.objectContaining({ by: 0, from: 1, act: "b" })]);
  expect(duel.own.mass).toBe(1000);
});

test("早く跳びすぎても、立ったままでも、つかまれて投げられる", () => {
  const still = new Duel();
  still.pass(1, {}, { keys: KEY.b });
  still.pass(ticks(1.6));
  expect(still.dodges()).toHaveLength(0);
  expect(still.own.mass).toBeLessThan(1000);
});

test("かわした直後のなぐるは、いきなり重い一撃になり、空振りした相手に届く", () => {
  const duel = new Duel();
  duel.met("b", 3);
  duel.pass(ticks(BODY.riposte), { keys: KEY.attack });
  const back = duel.cues.find((cue) => cue.kind === "act" && cue.by === 0 && cue.act === "attack");
  expect(back).toMatchObject({ step: 2 });
  duel.pass(TICKS);
  expect(duel.cues.some((cue) => cue.kind === "hit" && cue.to === 1 && cue.heavy)).toBe(true);
  expect(duel.own.coolLeap).toBeLessThan(ticks(actionOf("kaitai", "leap", 0).cool / 2));
});
