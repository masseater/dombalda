import { Vector3 } from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { Fleet, LIVERY, loadModel } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { lamps as light, lin } from "#/render/index.ts";
import type { V } from "#/render/index.ts";
import { diceOf } from "#/rules/index.ts";
import type { Foot } from "../convoy.ts";
import type { Halos } from "../halos.ts";
import { Live } from "../live.ts";
import type { Sight } from "../sight.ts";
import { Wires } from "../wires.ts";
import { GLOWS, lensAt } from "./crossings.ts";
import { curbs, guides } from "./curbs.ts";
import type { CurbKind } from "./curbs.ts";
import { avenueLights, poles, signals, streetLights, trees } from "./layout.ts";
import type { Light, Stand } from "./layout.ts";
import { Parking } from "./parking.ts";
import { Uprights } from "./uprights.ts";
import type { Give } from "./uprights.ts";

interface Lamp {
  spot: string;
  size: number;
  glow: V;
  bright: number;
  blinks?: boolean;
  pool?: boolean;
}

interface Breed {
  stands: readonly Stand[];
  long: number;
  wide: number;
  flat: number;
  gives?: Give;
  made: "steel" | "stone" | "leaf";
  far?: number;
  worn?: (row: number) => string;
  lamp?: (row: number) => Lamp | null;
}

interface Kin {
  made: Breed["made"];
  uprights: Uprights;
  fleet: Fleet;
  lamps: readonly (Lamp | null)[];
}

interface Wired {
  row: number;
  spot: string;
  poles: readonly [a: number, b: number];
}

const [SODIUM, TUBE, AMBER] = [0xffb066, 0xeaf6ff, 0xff9a20];
const LEAF: V = [0.05, 0.075, 0.02];
const LINES = ["high0", "high2", "low0", "low1"] as const;
const LINE = { sag: 0.55, thick: 0.022 } as const;
const STRAINED = 1.03;
const REACH = 0.85;
const TALL = 2.6;
const SEEN = 340;
const LOUD = 4;
const FLASHES = { every: 1.1, on: 0.4, day: 0.4 } as const;
const POLES = poles();
const LAMPS: readonly Light[] = [...avenueLights(), ...streetLights()];
const SIGNALS = signals();
const GUIDES = guides();
const CURBS = curbs();
const BULB: Lamp = { spot: "bulb", size: 2.1, glow: lin(SODIUM), bright: 0.6, pool: true };
const ON_CURB: Partial<Record<CurbKind, Lamp>> = {
  vend: { spot: "glow", size: 2.4, glow: lin(TUBE), bright: 0.34 },
  gate: { spot: "blink", size: 1.1, glow: lin(AMBER), bright: 0.8, blinks: true },
};

const BREEDS = {
  pole: {
    stands: POLES,
    long: 11,
    wide: 0.5,
    flat: 1.5,
    made: "stone",
    worn: (row) => (row % 3 === 1 ? "drums" : ""),
    lamp: () => ({ ...BULB, size: 1.5 }),
  },
  lamp: {
    stands: LAMPS,
    long: 7.6,
    wide: 0.4,
    flat: 1.42,
    gives: { by: 0.035, beats: 2.3, drags: 1.5 },
    made: "steel",
    worn: (row) => (LAMPS[row]!.size === 1 ? "flag" : ""),
    lamp: () => BULB,
  },
  signal: {
    stands: SIGNALS,
    long: 7,
    wide: 0.8,
    flat: 1.48,
    gives: { by: 0.05, beats: 1.7, drags: 1.2 },
    made: "steel",
  },
  tree: {
    stands: trees(),
    long: 6,
    wide: 2.2,
    flat: 1.24,
    gives: { by: 0.14, beats: 1.05, drags: 1.8 },
    made: "leaf",
  },
  guide: {
    stands: GUIDES,
    long: 7.6,
    wide: 2.4,
    flat: 1.46,
    gives: { by: 0.04, beats: 1.5, drags: 1.1 },
    made: "steel",
    worn: (row) => GUIDES[row]!.says,
  },
  curb: {
    stands: CURBS,
    long: 1.7,
    wide: 0.5,
    flat: 1.5,
    made: "steel",
    far: 330,
    worn: (row) => CURBS[row]!.kind,
    lamp: (row) => ON_CURB[CURBS[row]!.kind] ?? null,
  },
} satisfies Record<string, Breed>;

async function planted(id: string, breed: Breed): Promise<Kin> {
  const { stands, made, far = 520, worn, lamp } = breed;
  const livery = (glow: number) => ({ ...LIVERY.friend, lamp: glow });
  const fleet = new Fleet(await loadModel(id), {
    most: stands.length,
    near: 110,
    far,
    shade: 240,
    fat: 0.0004,
    veil: true,
    dust: 0.3,
    livery: { friend: livery(id === "curb" ? TUBE : SODIUM), foe: livery(AMBER) },
  });
  const uprights = new Uprights(fleet, stands, breed);
  const lamps = stands.map((_, row) => lamp?.(row) ?? null);
  lamps.forEach((each, row) => {
    fleet.tint(row, { bright: 0, foe: each?.blinks ?? false });
    uprights.wear(row, worn?.(row) ?? "");
  });
  return { made, uprights, fleet, lamps };
}

export class Street {
  readonly objects: readonly Object3D[];
  readonly #effects: Effects;
  readonly #halos: Halos;
  readonly #parking: Parking;
  readonly #kins: readonly Kin[];
  readonly #poles: Uprights;
  readonly #signals: Uprights;
  readonly #live: Live;
  readonly #wired: Wired[] = [];
  readonly #at = new Vector3();
  #dark: { x: number; z: number }[] = [];
  #clock = 0;

  private constructor(
    kins: Record<keyof typeof BREEDS, Kin>,
    parking: Parking,
    effects: Effects,
    halos: Halos,
  ) {
    this.#effects = effects;
    this.#halos = halos;
    this.#parking = parking;
    this.#kins = Object.values(kins);
    this.#poles = kins.pole.uprights;
    this.#signals = kins.signal.uprights;
    this.#live = new Live(new Wires(POLES.length * LINES.length), effects, diceOf(77), 0.4);
    POLES.forEach(({ next }, n) => {
      if (next) this.#strung(n);
    });
    const fleets = this.#kins.map(({ fleet }) => fleet.object);
    this.objects = [...parking.objects, ...fleets, this.#live.wires.mesh];
  }

  static async open(effects: Effects, halos: Halos): Promise<Street> {
    const [parking, ...kins] = await Promise.all([
      Parking.open(effects, halos, diceOf(6113)),
      ...Object.entries<Breed>(BREEDS).map(
        async ([id, breed]) => [id, await planted(id, breed)] as const,
      ),
    ]);
    const named = Object.fromEntries(kins) as Record<keyof typeof BREEDS, Kin>;
    return new Street(named, parking, effects, halos);
  }

  #strung(a: number): void {
    for (const spot of LINES) {
      const [from, to] = [a, a + 1].map((n) => this.#poles.place(n, spot, new Vector3())) as [
        Vector3,
        Vector3,
      ];
      const row = this.#live.wires.hang(from, to, LINE);
      this.#wired.push({ row, spot, poles: [a, a + 1] });
    }
  }

  walked(foot: Foot): void {
    this.#parking.walked(foot);
    this.#felled(foot);
  }

  tread(foot: Foot): void {
    this.#parking.tread(foot);
    this.#felled(foot);
  }

  #felled({ x, z, radius }: Foot): void {
    this.#live.tear(x, z, radius, radius * TALL);
    let loud = LOUD;
    for (const kin of this.#kins)
      for (const row of kin.uprights.tread({ x, z, radius: radius * REACH }))
        this.#snapped(kin, row, loud-- > 0);
  }

  darkened(): { x: number; z: number }[] {
    const all = this.#dark;
    this.#dark = [];
    return all;
  }

  #snapped({ uprights, fleet, made, lamps }: Kin, row: number, loud: boolean): void {
    const effects = this.#effects;
    const lamp = lamps[row];
    if (lamp) {
      const { x, y, z } = uprights.place(row, lamp.spot, this.#at);
      if (lamp.pool) this.#dark.push({ x, z });
      fleet.worn(row, 0, 0);
      if (loud && light.value > 0.3) effects.flash(x, y, z, 4);
    }
    if (!loud) return;
    const { x, z } = uprights.up(row, 0, this.#at);
    const at = { x, y: 0.5, z, dirY: 0.7, spread: 1 };
    if (made === "steel") effects.sparks({ ...at, speed: 20, count: 8, size: 0.9 });
    else if (made === "stone") effects.rubble({ ...at, speed: 11, count: 4, size: 0.45 });
    effects.puff({ x, y: 1, z, size: 2, secs: 1.2, tone: "earth" });
  }

  #landed({ uprights, made, lamps }: Kin, row: number): void {
    const effects = this.#effects;
    const big = uprights.long > 3;
    const { x, y, z } = uprights.up(row, uprights.long * 0.8, this.#at);
    const at = { x, y: y + 0.5, z, dirY: 0.4, spread: 1.2 };
    if (lamps[row]) effects.glass({ ...at, speed: 9, count: 5, size: 0.35 });
    if (!big) return;
    effects.puff({ x, y: y + 1.6, z, size: made === "leaf" ? 3.6 : 2.6, secs: 1.6, tone: "earth" });
    if (made === "leaf") effects.rubble({ ...at, speed: 9, count: 9, size: 0.5, tint: LEAF });
    else effects.sparks({ ...at, speed: 20, count: 9, size: 0.9 });
    effects.thud(x, z, 0.5);
  }

  step(secs: number, eye: Vector3, sight: Sight): void {
    this.#clock += secs;
    for (const { x, z, power } of this.#effects.thuds) {
      this.#parking.shaken(x, z, power);
      for (const { uprights } of this.#kins) uprights.shaken(x, z, power);
    }
    this.#parking.step(secs, eye);
    this.#pulled(secs, sight);
    this.#live.step(secs);
    for (const kin of this.#kins)
      for (const row of kin.uprights.step(secs, sight)) this.#landed(kin, row);
    for (const kin of this.#kins) this.#shone(kin, eye);
    this.#crossed(eye);
    for (const { fleet } of this.#kins) fleet.view(eye);
  }

  #pulled(secs: number, sight: Sight): void {
    const { wires } = this.#live;
    for (const { row, spot, poles: ends } of this.#wired) {
      wires.fade(row, Math.max(...ends.map((n) => this.#poles.gone(n))), sight, secs);
      ends.forEach((n, k) => {
        if (!this.#poles.falls(n)) return;
        const at = this.#poles.place(n, spot, this.#at);
        const end = k ? "b" : "a";
        wires.move(row, end, at);
        if (wires.strain(row) > STRAINED) this.#live.cut(row, end, at.clone());
      });
    }
  }

  #shone({ uprights, fleet, lamps }: Kin, eye: Vector3): void {
    const night = Math.round(light.value * 50) / 50;
    const flash = (this.#clock * FLASHES.every) % 1 < FLASHES.on ? 1 : 0;
    lamps.forEach((lamp, row) => {
      if (!lamp || !uprights.stands(row)) return;
      const lit = lamp.blinks ? flash * Math.max(night, FLASHES.day) : night;
      fleet.worn(row, 0, lit);
      if (lit === 0) return;
      const at = uprights.place(row, lamp.spot, this.#at);
      if (at.distanceToSquared(eye) < SEEN * SEEN)
        this.#halos.put(at, lamp.size, lamp.glow, lit * lamp.bright * (1 - uprights.gone(row)));
    });
  }

  #crossed(eye: Vector3): void {
    SIGNALS.forEach((signal, row) => {
      if (!this.#signals.stands(row)) return;
      const lens = lensAt(this.#clock, signal);
      this.#signals.wear(row, lens);
      const at = this.#signals.place(row, lens, this.#at);
      if (at.distanceToSquared(eye) < SEEN * SEEN)
        this.#halos.put(
          at,
          0.9,
          GLOWS[lens],
          (0.2 + light.value * 0.5) * (1 - this.#signals.gone(row)),
        );
    });
  }
}
