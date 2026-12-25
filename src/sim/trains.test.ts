import { expect, test } from "vite-plus/test";
import { FLOW_RULE, idle, KEY, LOTS, RAIL, TICKS, TRAIN_RULE } from "#/rules/index.ts";
import type { Cue, Intent } from "#/rules/index.ts";
import { Bout } from "./step.ts";

const SEATS = [
  { side: 0, hero: "futo", human: true },
  { side: 1, hero: "kanjo", human: true },
] as const;

class Line {
  readonly bout = new Bout({ seed: 3, seats: SEATS });
  readonly cues: Cue[] = [];

  constructor() {
    this.pass(FLOW_RULE.ready);
    this.world.flow.clock = TRAIN_RULE.every - TRAIN_RULE.bell;
  }

  get world() {
    return this.bout.world;
  }

  pass(secs: number, own: Partial<Intent> = {}): void {
    for (let left = Math.round(secs * TICKS); left > 0; left--) {
      this.bout.step([{ ...idle(), ...own }, idle()]);
      this.cues.push(...this.world.cues);
    }
  }

  runs() {
    return this.cues.flatMap((cue) => (cue.kind === "train" ? [cue.run] : []));
  }

  cargo() {
    return this.world.scraps.filter(({ scrap }) => scrap === "cargo");
  }
}

test("10 秒前に鳴り、だれも止めなければ、駅で 10 秒止まって反対の端へ抜けていく", () => {
  const line = new Line();
  line.pass(9);
  expect(line.runs()).toEqual(["due"]);
  line.pass(12);
  expect(line.runs()).toEqual(["due", "come", "halt"]);
  line.pass(20);
  expect(line.runs()).toEqual(["due", "come", "halt", "leave"]);
  expect(line.world.trains).toHaveLength(0);
  expect(line.cargo()).toHaveLength(0);
});

test("線路が切れていると、そこで落ちて、中身がまわりに散る", () => {
  const line = new Line();
  line.pass(1);
  const [train] = line.world.trains;
  const gap = LOTS.find(
    ({ kind, x, z }) =>
      kind === "rail" && z * train!.line > 0 && Math.abs(x + train!.way * 143) < 1,
  )!;
  line.world.town[gap.id] = 0;
  line.pass(16);
  const fell = line.cues.find((cue) => cue.kind === "derail")!;
  expect(Math.abs(fell.x - gap.x)).toBeLessThan(RAIL.span);
  const heaps = line.cargo();
  expect(heaps).toHaveLength(TRAIN_RULE.cars * TRAIN_RULE.heaps);
  const spilt = heaps.reduce((sum, { mass }) => sum + mass, 0);
  expect(spilt).toBeGreaterThan(line.world.heroes[0]!.cap * 0.4);
});

test("駅に止まった列車は、なぐり続けると脱線し、止めた人の上限が伸びる", () => {
  const line = new Line();
  line.pass(17);
  const { heroes, trains } = line.world;
  const [own] = heroes;
  const side = trains[0]!.line;
  Object.assign(own!, { x: 0, z: side * (RAIL.z - 24), mass: own!.cap });
  const { cap } = own!;
  line.pass(9, { keys: KEY.attack, aim: (side * Math.PI) / 2 });
  expect(line.cues.find((cue) => cue.kind === "derail")?.by).toBe(0);
  expect(own!.cap).toBeGreaterThan(cap);
});
