import type { Cut } from "./cut.ts";
import { moment } from "./cut.ts";
import type { Moment } from "./cut.ts";

type Pick = [
  name: string,
  seed: number,
  cast: string,
  tick: number,
  at: [number, number],
  turn: number,
];

const FIGHTS: Pick[] = [
  ["ebi-a", 6065, "gyu,tofu,hamaguri,ebi,shiitake,kani", 3308, [3, -5], -0.7],
  ["ebi-b", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12244, [6, 2], 0],
  ["kani-a", 6022, "kani,gyu,hamaguri,tofu,ebi,mochi", 13016, [-4, -2], -0.2],
  ["kani-b", 6070, "kani,gyu,shiitake,tofu,ebi,hamaguri", 9449, [-6, 2], 0.8],
  ["gyu-a", 6050, "negi,gyu,hamaguri,kani,ebi,mochi", 12878, [5, -9], -0.3],
  ["gyu-b", 6016, "negi,mochi,gyu,hamaguri,ebi,shiitake", 9166, [-5, -5], 1.1],
  ["negi-a", 6037, "kani,ebi,mochi,negi,gyu,tofu", 12894, [2, -3], -0.3],
  ["negi-b", 6052, "ebi,tofu,mochi,gyu,negi,hamaguri", 16852, [8, 4], -0.8],
  ["hama-a", 6055, "gyu,tofu,shiitake,mochi,hamaguri,kani", 6327, [4, -1], -0.6],
  ["hama-b", 6062, "kani,gyu,tofu,hamaguri,mochi,shiitake", 13023, [5, 1], 1.3],
  ["tofu-a", 6019, "gyu,mochi,ebi,tofu,shiitake,hamaguri", 4153, [17, -20], 0],
  ["tofu-b", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12889, [-7, 3], -0.4],
  ["mochi-a", 6030, "gyu,negi,kani,mochi,tofu,hamaguri", 12687, [0, -5], 0.1],
  ["mochi-b", 6051, "mochi,hamaguri,shiitake,kani,gyu,tofu", 3973, [18, -19], -0.2],
  ["shii-a", 6032, "tofu,ebi,mochi,kani,hamaguri,shiitake", 10520, [-24, -11], 1.3],
  ["shii-b", 6045, "negi,gyu,hamaguri,shiitake,mochi,ebi", 3879, [-10, 19], 0],
];

type Angled = [...Pick, pitch: number, far: number];

const ANGLED: Angled[] = [
  ["ebi-a-v", 6065, "gyu,tofu,hamaguri,ebi,shiitake,kani", 3308, [5.5, -5.7], -1.2, 0.56, 14],
  ["ebi-a-w", 6065, "gyu,tofu,hamaguri,ebi,shiitake,kani", 3308, [5.5, -5.7], -0.5, 0.56, 14],
  ["ebi-b-v", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12244, [0.7, 3.5], 0.4, 0.26, 14],
  ["ebi-b-w", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12244, [0.7, 3.5], -0.2, 0.56, 17],
  ["kani-a-v", 6022, "kani,gyu,hamaguri,tofu,ebi,mochi", 13016, [1.8, -0.9], -0.2, 0.26, 20],
  ["kani-a-w", 6022, "kani,gyu,hamaguri,tofu,ebi,mochi", 13016, [1.8, -0.9], 1.4, 0.36, 23],
  ["kani-b-v", 6070, "kani,gyu,shiitake,tofu,ebi,hamaguri", 9449, [-2.9, -1.8], 1, 0.56, 17],
  ["kani-b-w", 6070, "kani,gyu,shiitake,tofu,ebi,hamaguri", 9449, [-2.9, -1.8], 0.2, 0.46, 20],
  ["gyu-a-v", 6050, "negi,gyu,hamaguri,kani,ebi,mochi", 12878, [5.5, -9.3], -0.7, 0.56, 14],
  ["gyu-a-w", 6050, "negi,gyu,hamaguri,kani,ebi,mochi", 12878, [5.5, -9.3], -1.3, 0.56, 14],
  ["gyu-b-v", 6016, "negi,mochi,gyu,hamaguri,ebi,shiitake", 9166, [-4.4, 0.3], 0.4, 0.56, 14],
  ["gyu-b-w", 6016, "negi,mochi,gyu,hamaguri,ebi,shiitake", 9166, [-4.4, 0.3], 1, 0.56, 14],
  ["negi-a-v", 6037, "kani,ebi,mochi,negi,gyu,tofu", 12894, [-0.5, -1.6], 0.1, 0.56, 17],
  ["negi-b-v", 6052, "ebi,tofu,mochi,gyu,negi,hamaguri", 16852, [2.5, 0.1], 1.1, 0.56, 20],
  ["negi-b-w", 6052, "ebi,tofu,mochi,gyu,negi,hamaguri", 16852, [2.5, 0.1], 0.6, 0.56, 17],
  ["hama-a-v", 6055, "gyu,tofu,shiitake,mochi,hamaguri,kani", 6327, [4.9, 1.2], -1.2, 0.56, 14],
  ["hama-a-w", 6055, "gyu,tofu,shiitake,mochi,hamaguri,kani", 6327, [4.9, 1.2], -0.6, 0.46, 14],
  ["hama-b-v", 6062, "kani,gyu,tofu,hamaguri,mochi,shiitake", 13023, [3.7, 2.8], -0.3, 0.56, 14],
  ["hama-b-w", 6062, "kani,gyu,tofu,hamaguri,mochi,shiitake", 13023, [3.7, 2.8], -1.4, 0.56, 14],
  ["tofu-a-v", 6019, "gyu,mochi,ebi,tofu,shiitake,hamaguri", 4153, [18, -21.1], -0.9, 0.56, 14],
  ["tofu-a-w", 6019, "gyu,mochi,ebi,tofu,shiitake,hamaguri", 4153, [18, -21.1], -0.1, 0.56, 14],
  ["tofu-b-v", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12889, [-5.2, 2.1], 1.3, 0.26, 17],
  ["tofu-b-w", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12889, [-5.2, 2.1], 0.8, 0.56, 17],
  ["mochi-a-v", 6030, "gyu,negi,kani,mochi,tofu,hamaguri", 12687, [-1.5, -7.3], 1.4, 0.56, 17],
  ["mochi-b-v", 6051, "mochi,hamaguri,shiitake,kani,gyu,tofu", 3973, [16.9, -21.4], 1.4, 0.56, 14],
  ["mochi-b-w", 6051, "mochi,hamaguri,shiitake,kani,gyu,tofu", 3973, [16.9, -21.4], 0.9, 0.56, 14],
  ["shii-a-v", 6032, "tofu,ebi,mochi,kani,hamaguri,shiitake", 10520, [-25.1, -10.7], 1.1, 0.56, 14],
  ["shii-a-w", 6032, "tofu,ebi,mochi,kani,hamaguri,shiitake", 10520, [-25.1, -10.7], 0.6, 0.56, 14],
  ["shii-b-v", 6045, "negi,gyu,hamaguri,shiitake,mochi,ebi", 3879, [-7.3, 19.8], -0.4, 0.56, 17],
  ["shii-b-w", 6045, "negi,gyu,hamaguri,shiitake,mochi,ebi", 3879, [-7.3, 19.8], 0.2, 0.56, 14],
  ["kani-c-v", 6003, "tofu,ebi,negi,kani,gyu,hamaguri", 3298, [4.5, 1.1], -1.3, 0.26, 14],
  ["gyu-c-v", 6070, "kani,gyu,shiitake,tofu,ebi,hamaguri", 11066, [14.7, -22.3], 1.3, 0.56, 14],
  ["gyu-c-w", 6070, "kani,gyu,shiitake,tofu,ebi,hamaguri", 11066, [14.7, -22.3], 0.7, 0.56, 14],
  ["tofu-c-v", 6070, "kani,gyu,shiitake,tofu,ebi,hamaguri", 7267, [-25, -12.3], 1.4, 0.36, 14],
  ["mochi-c-v", 6060, "kani,mochi,gyu,negi,shiitake,ebi", 5750, [-4.2, 3.4], 0.7, 0.56, 17],
  ["mochi-c-w", 6060, "kani,mochi,gyu,negi,shiitake,ebi", 5750, [-4.2, 3.4], -0.8, 0.56, 17],
  ["shii-c-v", 6031, "shiitake,tofu,gyu,negi,kani,mochi", 6881, [12.4, -9.1], 0.1, 0.56, 17],
  ["shii-c-w", 6031, "shiitake,tofu,gyu,negi,kani,mochi", 6881, [12.4, -9.1], 0.7, 0.56, 17],
  ["clash-a-v", 6051, "mochi,hamaguri,shiitake,kani,gyu,tofu", 3990, [15.7, -20.4], 1.2, 0.56, 14],
  ["clash-a-w", 6051, "mochi,hamaguri,shiitake,kani,gyu,tofu", 3990, [15.7, -20.4], 0.7, 0.56, 14],
  ["clash-b-v", 6003, "tofu,ebi,negi,kani,gyu,hamaguri", 3330, [4.9, 2.8], 0.2, 0.56, 17],
  ["clash-b-w", 6003, "tofu,ebi,negi,kani,gyu,hamaguri", 3330, [4.9, 2.8], -0.4, 0.46, 17],
  ["clash-c-v", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12900, [-5.2, 2], 1.4, 0.56, 17],
  ["clash-c-w", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12900, [-5.2, 2], 0.9, 0.56, 17],
  ["clash-d-v", 6050, "negi,gyu,hamaguri,kani,ebi,mochi", 12840, [1.6, -6], 1.4, 0.56, 17],
  ["clash-d-w", 6050, "negi,gyu,hamaguri,kani,ebi,mochi", 12840, [1.6, -6], -1.2, 0.56, 17],
  ["clash-e-v", 6021, "ebi,shiitake,mochi,gyu,hamaguri,tofu", 9780, [13, -18.2], -0.4, 0.56, 17],
  ["clash-e-w", 6021, "ebi,shiitake,mochi,gyu,hamaguri,tofu", 9780, [13, -18.2], 1, 0.46, 17],
  ["clash-f-v", 6009, "mochi,negi,gyu,tofu,kani,ebi", 12810, [10.3, 3.2], 1.4, 0.56, 14],
  ["clash-f-w", 6009, "mochi,negi,gyu,tofu,kani,ebi", 12810, [10.3, 3.2], -0.6, 0.56, 14],
];

const CLASHES: Pick[] = [
  ["a", 6051, "mochi,hamaguri,shiitake,kani,gyu,tofu", 3990, [17, -20], 1.3],
  ["b", 6003, "tofu,ebi,negi,kani,gyu,hamaguri", 3330, [5, 2], 0.1],
  ["c", 6053, "mochi,shiitake,tofu,gyu,negi,ebi", 12900, [-6, 3], -0.4],
  ["d", 6050, "negi,gyu,hamaguri,kani,ebi,mochi", 12840, [1, -5], -0.7],
  ["e", 6021, "ebi,shiitake,mochi,gyu,hamaguri,tofu", 9780, [15, -18], -0.6],
  ["f", 6009, "mochi,negi,gyu,tofu,kani,ebi", 12810, [9, 3], 0],
  ["g", 6069, "shiitake,kani,negi,gyu,hamaguri,ebi", 13102, [-11, 4], 0],
  ["h", 6012, "hamaguri,ebi,shiitake,kani,tofu,negi", 1060, [0, -18], 0],
];

const LADLES: Pick[] = [
  ["a", 6060, "kani,mochi,gyu,negi,shiitake,ebi", 9383, [-35, -18], 1.1],
  ["b", 6064, "mochi,kani,hamaguri,negi,gyu,ebi", 6609, [-19, 25], -1.1],
  ["c", 6012, "hamaguri,ebi,shiitake,kani,tofu,negi", 9431, [-19, 25], -1.3],
];

const LIFTS: [string, number, string, number, number][] = [
  ["ebi", 6042, "kani,tofu,hamaguri,mochi,ebi,negi", 10815, 4],
  ["hama", 6043, "hamaguri,ebi,mochi,shiitake,tofu,kani", 13633, 0],
  ["tofu", 6030, "gyu,negi,kani,mochi,tofu,hamaguri", 13633, 4],
];

const DYES: Pick[] = [
  ["a", 6031, "shiitake,tofu,gyu,negi,kani,mochi", 4770, [0, 0], 0],
  ["b", 6008, "shiitake,gyu,hamaguri,mochi,ebi,negi", 6390, [0, 0], 0],
  ["c", 6033, "hamaguri,negi,gyu,shiitake,kani,mochi", 1530, [0, 0], 0],
];

function picked([, seed, cast, tick, at]: Pick, you = 0): Moment {
  return moment(seed, cast, tick, at, you);
}

export function tryouts(): Cut[] {
  let clock = 200;
  const spanned = (secs: number) => {
    const from = clock;
    clock += secs + 1;
    return { from, to: from + secs };
  };
  const close = (group: string, each: Pick, far: number, pitch: number): Cut => {
    const { match, tick, x, z } = picked(each);
    const { from, to } = spanned(1.34);
    const key = { x, y: 1.6, z, fov: 34, pitch, turn: each[5] };
    return {
      name: `try-${group}-${each[0]}`,
      from,
      to,
      land: { tick, at: from + 0.34 },
      match,
      track: { keys: [{ ...key, at: from, far }] },
    };
  };
  const angled = ANGLED.map((each, at) =>
    close((6 + (at % 4)).toString(), each.slice(0, 6) as Pick, each[7], each[6]),
  );
  return [
    ...angled,
    ...FIGHTS.map((each, at) => close(at < 8 ? "0" : "1", each, 16, 0.36)),
    ...CLASHES.map((each) => close("2-clash", each, 14, 0.3)),
    ...LADLES.map((each): Cut => {
      const { match, tick } = picked(each);
      const { from, to } = spanned(4);
      const key = { x: 0, z: 0, fov: 36, y: 6, far: 32, pitch: 0.2, turn: each[5] * 0.6 };
      return {
        name: `try-3-ladle-${each[0]}`,
        from,
        to,
        land: { tick, at: from + 1 },
        match,
        track: { on: "ladle", keys: [{ ...key, at: from }] },
      };
    }),
    ...LIFTS.map(([name, seed, cast, tick, you]): Cut => {
      const { match } = moment(seed, cast, tick, [0, 0], you);
      const { from, to } = spanned(3);
      const key = { x: 0, y: 2.4, z: 0, fov: 34, far: 18, pitch: 0.3, turn: 0 };
      return {
        name: `try-3-lift-${name}`,
        from,
        to,
        land: { tick, at: from + 2 },
        match,
        hud: "tags",
        track: { on: { hero: you }, keys: [{ ...key, at: from }] },
      };
    }),
    ...DYES.map((each): Cut => {
      const { match, tick } = picked(each);
      const { from, to } = spanned(3);
      const key = { x: 0, y: 0, z: 0, far: 126, pitch: 1.35, fov: 50, turn: 0 };
      return {
        name: `try-4-dye-${each[0]}`,
        from,
        to,
        land: { tick, at: from },
        match,
        gears: [
          { at: from, speed: 26 },
          { at: to, speed: 26 },
        ],
        track: { keys: [{ ...key, at: from }] },
      };
    }),
    ...[
      { ...picked(CLASHES[0]!, 0), name: "a" },
      { ...picked(CLASHES[2]!, 2), name: "b" },
      { ...picked(CLASHES[5]!, 2), name: "c" },
    ].map(({ match, tick, name }): Cut => {
      const { from, to } = spanned(3);
      return {
        name: `try-5-brawl-${name}`,
        from,
        to,
        land: { tick, at: from + 1 },
        match,
        hud: "whole",
      };
    }),
    ...[
      { name: "melt", ...moment(6047, "shiitake,kani,hamaguri,tofu,ebi,mochi", 11144, [46, 0]) },
      { name: "shime", ...moment(6028, "kani,ebi,mochi,shiitake,gyu,hamaguri", 12692, [0, 0]) },
    ].map(({ match, tick, name, x, z }): Cut => {
      const { from, to } = spanned(4);
      const far = name === "melt" ? 22 : 100;
      const key = { x, y: 2.6, z, fov: 34, far, pitch: name === "melt" ? 0.22 : 0.5, turn: -0.2 };
      return {
        name: `try-5-${name}`,
        from,
        to,
        land: { tick, at: from + 2 },
        match,
        track: { keys: [{ ...key, at: from }] },
      };
    }),
  ];
}
