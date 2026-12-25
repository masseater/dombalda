import { expect, test } from "vite-plus/test";
import { Brain } from "#/brains/index.ts";
import { Feed, Shelf } from "#/net/index.ts";
import type { Frame, Note, Parcel } from "#/net/index.ts";
import { AKA, AO, diceOf, CREW, HEROES, SIDES } from "#/rules/index.ts";
import type { Cue, Side } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import { readable } from "#/wire/index.ts";

const NOTE: Note = { round: 1, echo: 0, kept: 0, missed: 0, settled: 0, early: 0 };

function bout(seed: number) {
  const game = new Bout({
    seed,
    seats: SIDES.flatMap((side) => HEROES.map((hero) => ({ side, hero, human: false }))),
  });
  const brains = game.world.heroes.map((_, at) => new Brain(seed + at, "keen"));
  return {
    world: game.world,
    step: () => {
      const { heroes, tick } = game.world;
      game.step(heroes.map((hero, at) => brains[at]!.think(game.world, hero, tick)));
    },
  };
}

function read(shelf: Shelf, parcel: Parcel): Frame | undefined {
  return readable(parcel, (from) => {
    from.uint(1);
    return shelf.read(from);
  });
}

function plain(cue: Cue): Cue {
  return { ...cue, ago: 0 };
}

function told(seed: number, side: Side, { loss, late }: { loss: number; late: number }) {
  const { world, step } = bout(seed);
  const dice = diceOf(seed);
  const feed = new Feed(side);
  const shelf = new Shelf();
  const seat = side * CREW;
  const line: { due: number; parcel: Parcel }[] = [];
  const acks: number[] = [];
  const heard: Cue[] = [];
  const happened: Cue[] = [];
  let bytes = 0;
  let last: Frame | undefined;
  const count = 2400;
  for (let tick = 1; tick <= count + late; tick++) {
    if (tick <= count) {
      step();
      happened.push(...world.cues.map(plain));
      feed.put(world, tick * 33);
    }
    const parcel = feed.pack(seat, NOTE, acks[tick - late] ?? 0, 0);
    bytes += tick > late * 2 ? parcel.length : 0;
    if (dice.next() >= loss) line.push({ due: tick + Math.floor(dice.next() * late), parcel });
    for (const sent of line.filter(({ due }) => due === tick)) {
      const frame = read(shelf, sent.parcel);
      if (frame?.newest) last = frame;
      heard.push(...(frame?.sheet.cues.map(plain) ?? []));
    }
    acks[tick] = shelf.newest;
  }
  return { world, seat, last: last!, heard, happened, each: bytes / (count - late) };
}

test("荷物が欠けて順が入れ替わっても、確かめ済みの版からの差分だけで同じ状態になる", () => {
  const { world, seat, last, each } = told(7, AKA, { loss: 0.2, late: 7 });
  const seen = last.sheet.snapshot;
  const hero = world.heroes[seat]!;
  expect(seen.tick).toBe(world.tick);
  expect(Math.abs(seen.heroes[seat]!.x - hero.x)).toBeLessThan(0.01);
  expect(seen.heroes[seat]!.mass).toBe(Math.round(hero.mass));
  expect(seen.mobs.map((mob) => mob.id)).toEqual(world.mobs.map((mob) => mob.id));
  expect(seen.posts.map((post) => post.hp)).toEqual(world.posts.map((post) => Math.round(post.hp)));
  expect(seen.town).toEqual(world.town);
  expect(seen.scraps.map((scrap) => scrap.mass)).toEqual(world.scraps.map((scrap) => scrap.mass));
  expect(last.sheet.own(seat).coolA).toBe(hero.coolA);
  expect(each).toBeLessThan(560);
});

test("欠けた荷物の中の出来事も、1度ずつ全部届く", () => {
  const { heard, happened } = told(11, AO, { loss: 0.2, late: 7 });
  const names = (cues: Cue[]) => cues.map((cue) => cue.kind).sort();
  expect(names(heard)).toEqual(names(happened));
});
