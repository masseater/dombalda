import { expect, test } from "vite-plus/test";
import { Tableau } from "#/play/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA, HEROES, SIDES } from "#/rules/index.ts";
import type { Cue, FlowState } from "#/rules/index.ts";
import { APART, Clerk, FORGET, quietFor, wordAt, wordOf, WORDS } from "./clerk.ts";
import type { WordId } from "./clerk.ts";
import pressed from "./pressed.json" with { type: "json" };

const spots = pressed.menus.clerk;
const secsOf = (line: keyof typeof spots) => spots[line].secs;
const names = Object.keys(WORDS) as WordId[];

function sceneWith(flow: Partial<FlowState>): Scene {
  const poses = HEROES.map((hero, at) => ({
    hero,
    side: SIDES[at < 4 ? 0 : 1],
    x: at * 2,
    z: 1,
    face: 0,
    done: 50,
  }));
  const plain = new Tableau().at(900, poses, []);
  return { ...plain, you: 0, flow: { ...plain.flow, phase: "boil", clock: 100, ...flow } };
}

test("次の声は、前の声が終わって8秒たつまで出さない", () => {
  const clerk = new Clerk(secsOf);
  let free = 0;
  let count = 0;
  for (let now = 0; now < 300; now += 0.25) {
    const word = names[Math.round(now * 4) % names.length]!;
    const said = clerk.call(word, now);
    if (!said) continue;
    expect(said.at).toBeGreaterThanOrEqual(free);
    free = said.at + secsOf(said.line) + APART;
    count += 1;
  }
  expect(count).toBeGreaterThan(20);
});

test("同じ言葉は、言い方を替えても30秒空ける", () => {
  const clerk = new Clerk(secsOf);
  const said = Array.from({ length: 400 }, (_, now) => clerk.call("ripe", now)).filter(
    (saying) => saying !== undefined,
  );
  expect(new Set(said.map(({ line }) => line)).size).toBe(2);
  said.slice(1).forEach(({ at }, turn) => {
    expect(at - said[turn]!.at).toBeGreaterThanOrEqual(FORGET);
  });
});

test("お会計の声は、直前の声が終わるのを少しだけ待つ", () => {
  const clerk = new Clerk(secsOf);
  const last = clerk.call("marked", 0)!;
  const free = last.at + secsOf(last.line) + APART;
  expect(clerk.call("bill", free - 8)).toBeUndefined();
  expect(clerk.call("bill", free - 3)?.at).toBeCloseTo(free);
});

test("食べごろの声は、灰汁、箸、シメの知らせが近いときは譲る", () => {
  const calm = { akuIn: 60, hashi: "away", hashiIn: 60 } as const;
  const talks = (flow: Partial<FlowState>, word: WordId) =>
    new Clerk(secsOf).call(word, 0, quietFor(word, sceneWith(flow))) !== undefined;
  expect(talks(calm, "ripe")).toBe(true);
  expect(talks({ ...calm, akuIn: 9 }, "ripe")).toBe(false);
  expect(talks({ ...calm, hashiIn: 9 }, "ripe")).toBe(false);
  expect(talks({ ...calm, clock: 472 }, "ripe")).toBe(false);
  expect(talks({ ...calm, akuIn: 9 }, "hashi")).toBe(true);
  expect(talks({ ...calm, clock: 472 }, "hashi")).toBe(false);
  expect(talks({ ...calm, hashiIn: 5, clock: 480, phase: "shime" }, "closing")).toBe(true);
});

test("呼び声は、店の出入りと鍋の大きな出来事だけに付く", () => {
  const scene = sceneWith({});
  const spot = { ago: 0, x: 0, z: 0 };
  const cues: [Cue, WordId | undefined][] = [
    [{ ago: 0, kind: "phase", phase: "boil" }, "fire"],
    [{ ago: 0, kind: "phase", phase: "shime" }, "closing"],
    [{ ago: 0, kind: "phase", phase: "over" }, undefined],
    [{ ...spot, kind: "aku", risen: true, side: AKA }, "scum"],
    [{ ...spot, kind: "aku", risen: false, side: AKA }, undefined],
    [{ ...spot, kind: "hashi", stage: "seek", prey: 0 }, "marked"],
    [{ ...spot, kind: "hashi", stage: "seek", prey: 3 }, "hashi"],
    [{ ...spot, kind: "hashi", stage: "snap", prey: 3 }, undefined],
    [{ ago: 0, kind: "done", to: 0, done: "prime" }, "ripe"],
    [{ ago: 0, kind: "done", to: 1, done: "prime" }, undefined],
  ];
  for (const [cue, word] of cues) expect(wordOf(cue, scene)).toBe(word);
  expect(wordAt("front", "gather")).toBe("welcome");
  expect(wordAt("match", "receipt")).toBe("bill");
  expect(wordAt("receipt", "gather")).toBe("again");
  expect(wordAt("receipt", "front")).toBe("thanks");
  expect(wordAt("receipt", "receipt")).toBeUndefined();
  expect(wordAt("match", "front")).toBeUndefined();
  expect(wordAt("gather", "match")).toBeUndefined();
});

test("録った声は、どれもどこかで使う", () => {
  const used = Object.values(WORDS).flatMap(({ lines }): readonly string[] => lines);
  expect(used.sort()).toEqual(Object.keys(spots).sort());
});
