import { joined } from "#/forge/index.ts";
import type { Kit, Piece } from "#/forge/index.ts";
import { grids, inverter, scute, tank } from "./belly.ts";
import { bogie } from "./bogie.ts";
import { coach, SHELL } from "./coach.ts";
import type { Bay, Skin } from "./coach.ts";
import { stump } from "./coupler.ts";
import type { Link } from "./formation.ts";
import { numberPlate, sideSign, sticker } from "./marks.ts";

export interface Car extends Link {
  size: number;
  gap: number;
  skin: Skin;
  neck?: boolean;
  short?: boolean;
}

const DOOR = 1.5;
const END = 0.82;
const STUCK = ["cool", "seat", "door"] as const;

export const shellOf = ({ long, gap, size }: Car) => (long - gap) / size;

function baysOf(shell: number, neck: boolean): Bay[] {
  const body = shell - SHELL.fold * 2;
  const door: Bay = { wide: DOOR, glass: "lit", door: true };
  if (neck) {
    const window: Bay = { wide: (body - DOOR) / 2, glass: "lit" };
    return [window, door, window];
  }
  const end: Bay = { wide: END, glass: "dark" };
  const middle: Bay = { wide: body - (DOOR + END) * 2, glass: "lit" };
  return [end, door, middle, door, end];
}

function lettering(k: Kit, neck: boolean, n: number): (Piece | null | undefined)[] {
  const z = SHELL.half + 0.05;
  const code = `カ 38${String(n + 2).padStart(2, "0")}`;
  const bound = n % 2 ? "環状 外回り" : "環状 各駅停車";
  return [1, -1].flatMap((side) => {
    const turn = side > 0 ? 0 : 180;
    return [
      numberPlate(k, code)
        ?.at(neck ? side * -1.7 : 0, -0.8, z)
        .turn(0, turn, 0),
      sideSign(k, bound)
        ?.at(neck ? 0 : side * -1.4, 1.41, z + 0.02)
        .turn(0, turn, 0),
      sticker(k, STUCK[n % STUCK.length]!)
        ?.at(neck ? side * 1.75 : side * 0.3, 0.24, z - 0.02)
        .turn(0, turn, 0),
    ];
  });
}

export function carriage(k: Kit, car: Car, n: number): Piece {
  const shell = shellOf(car);
  const { neck = false, short = false } = car;
  const spread = shell / 2 - 1.75;
  const under = neck
    ? [
        bogie(k, true).at(0, SHELL.rail, 0),
        ...[-1, 1].map((s) => scute(k, 1.2, 3.6).at(s * (shell / 2 - 1.05), SHELL.floor, 0)),
      ]
    : [
        ...(short ? [0] : [spread, -spread]).map((x) => bogie(k).at(x, SHELL.rail, 0)),
        inverter(k, 1.8).at(short ? 2.6 : 0, -1.95, 1.4),
        grids(k, 1.6).at(short ? -2.5 : 0, -1.9, -1.4),
        tank(k, 1.7, 0.36)?.at(short ? 2.6 : 0, -2.2, short ? -0.6 : 0),
      ];
  return joined(
    coach(k, { long: shell, skin: car.skin, right: baysOf(shell, neck), seed: n * 3 }),
    ...lettering(k, neck, n),
    ...under,
    stump(k)
      .flip("x")
      .at(-shell / 2 + 0.3, -0.5, 0),
  ).grow(car.size);
}
