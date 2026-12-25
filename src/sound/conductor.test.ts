import { expect, test } from "vite-plus/test";
import { Conductor, PHRASE } from "./conductor.ts";
import type { Bar, Mood } from "./conductor.ts";

const CALM: Mood = { share: 0.5, heat: 0, done: "raw", aku: false, hurry: false };
const all = () => true;

function played(conductor: Conductor, mood: Partial<Mood>, bars: number): Bar[] {
  return Array.from({ length: bars }, () => conductor.next({ ...CALM, ...mood }, all));
}

test("だしの割合が傾くと、押す曲と押される曲に分かれる", () => {
  const pushing = new Conductor();
  const pressed = new Conductor();
  expect(played(pushing, { share: 0.56 }, 1)[0]!.cell).toMatch(/^push/);
  expect(played(pressed, { share: 0.44 }, 1)[0]!.cell).toMatch(/^pressed/);
  expect(played(new Conductor(), {}, 1)[0]!.cell).toBe("even0");
});

test("割合が境目で揺れても、曲は行ったり来たりしない", () => {
  const conductor = new Conductor();
  played(conductor, { share: 0.53 }, 1);
  const families = Array.from({ length: 40 }, (_, turn) => {
    conductor.next({ ...CALM, share: turn % 2 ? 0.51 : 0.525 }, all);
    return conductor.family;
  });
  expect(new Set(families)).toEqual(new Set(["push"]));
});

test("曲の切り替えは4小節の区切りで、乱戦だけは次の小節で起きる", () => {
  const conductor = new Conductor();
  played(conductor, {}, 3);
  expect(played(conductor, { share: 0.6 }, 1)[0]).toMatchObject({ cell: "even0", bar: 3 });
  expect(played(conductor, { share: 0.6 }, 1)[0]).toMatchObject({ cell: "push1", bar: 0 });
  played(conductor, { share: 0.6 }, 1);
  expect(played(conductor, { share: 0.6, heat: 0.9 }, 1)[0]).toMatchObject({
    cell: "brawl0",
    bar: 0,
  });
});

test("同じ形勢が続いても、同じ曲を繰り返さない", () => {
  const cells = played(new Conductor(), { share: 0.6 }, PHRASE * 4)
    .filter((bar) => bar.bar === 0)
    .map((bar) => bar.cell);
  expect(new Set(cells).size).toBe(4);
});

test("まだ届いていない曲は飛ばして、届いている曲で続ける", () => {
  const first = new Conductor().next(CALM, (cell) => cell === "push2");
  expect(first.cell).toBe("push2");
});

test("煮え加減ごとに、ふたの鳴り方が変わる", () => {
  const lids = (["raw", "warm", "prime", "over"] as const).map(
    (done) => new Conductor().next({ ...CALM, done }, all).lid,
  );
  expect(lids).toEqual([undefined, "warm", "prime", "over"]);
});

test("おたまの曲は割り込んで4小節で終わり、打楽器を止める", () => {
  const conductor = new Conductor();
  played(conductor, {}, 2);
  conductor.force("ours", 4);
  const bars = played(conductor, {}, 5);
  expect(bars.slice(0, 4).map((bar) => bar.cell)).toEqual(["ours", "ours", "ours", "ours"]);
  expect(bars[0]!.floor).toEqual([]);
  expect(bars[4]!.bar).toBe(0);
});
