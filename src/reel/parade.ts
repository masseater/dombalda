import { kitOf } from "#/heroes/index.ts";
import { AKA, HEROES, priceOf, rival, SHIRO } from "#/rules/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";
import { faceOf, wayOf } from "./cut.ts";
import type { Cut } from "./cut.ts";
import { tickOf } from "./rehearsal.ts";
import type { Drama } from "./rehearsal.ts";
import { onset } from "./score.ts";
import type { Score } from "./score.ts";

const NEAR = { x: -1.6, z: 0.9 };
const AWAY = { x: 2.7, z: -1.5 };
const PRESS = 24;
const BROAD: Partial<Record<HeroId, number>> = { kani: 1.75 };

function roll(way: number): { at: number; until: number; move: readonly [number, number] }[] {
  return [
    { at: PRESS, until: PRESS + 18, move: [way * 0.87, -0.49] },
    { at: PRESS + 19, until: PRESS + 90, move: [way * -0.6, 0.8] },
  ];
}

function duel(hero: HeroId, foe: HeroId, side: Side): Drama {
  const way = wayOf(side);
  return {
    seed: 3,
    soup: [{ side, x: 0, z: 0, size: 30 }],
    parts: [
      {
        hero,
        side,
        x: way * NEAR.x,
        z: NEAR.z,
        face: faceOf(side),
        done: 82,
        level: 8,
        lines: [
          { at: PRESS, until: PRESS + 24, toward: [way * AWAY.x, AWAY.z], press: ["ult"] },
          ...(hero === "ebi" ? roll(way) : []),
        ],
      },
      {
        hero: foe,
        side: rival(side),
        x: way * AWAY.x,
        z: AWAY.z,
        face: faceOf(rival(side)),
        done: 60,
      },
    ],
  };
}

export function parade(score: Score): Cut[] {
  return HEROES.map((hero, at): Cut => {
    const side = at % 2 === 0 ? AKA : SHIRO;
    const way = wayOf(side);
    const from = onset(score, "hero", at);
    const to = at + 1 < HEROES.length ? onset(score, "hero", at + 1) : onset(score, "shout");
    const beat = 60 / score.bpm;
    const drama = duel(hero, HEROES[(at + 1) % HEROES.length]!, side);
    const key = { x: way * 0.4, y: 1.7, z: 0, pitch: 0.16, fov: 32, right: way * 0.09 };
    const broad = BROAD[hero] ?? 1;
    return {
      name: `hero-${hero}`,
      from,
      to,
      land: { tick: tickOf(drama, (cue) => cue.kind === "hit"), at: from + beat * 2 },
      drama,
      gears: [
        { at: from + beat * 2, speed: 1 },
        { at: from + beat * 2.2, speed: 0.4 },
        { at: from + beat * 3, speed: 0.5 },
        { at: to, speed: 1.2 },
      ],
      track: {
        keys: [
          { ...key, at: from, far: 9.5, turn: way * -0.45 },
          { ...key, at: from + beat * 2, far: 10 * broad, turn: way * -0.35 },
          { ...key, at: to, far: 12 * broad, turn: way * -0.2 },
        ],
      },
      captions: [
        {
          kind: "strip",
          words: kitOf(hero).name,
          price: priceOf(kitOf(hero)),
          at: from,
          x: 0.5 - way * 0.38,
          y: 0.36,
          size: 0.125,
          tilt: way * -2,
        },
      ],
    };
  });
}
