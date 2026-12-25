import { clamp, gap, mix } from "#/math.ts";
import { DAY, sizeOf, TICKS, TRAIN_RULE } from "#/rules/index.ts";
import type { HeroId, HeroState } from "#/rules/index.ts";
import type { Ear } from "#/stage/index.ts";
import { deepOf } from "./order.ts";
import { bondOf } from "./orders.ts";
import type { Heard } from "./orders.ts";
import type { AirId } from "./pantry.ts";
import { besides } from "./rails.ts";
import type { Loop, Tray } from "./tray.ts";

const HUMS: Record<HeroId, AirId> = { futo: "futoHum", kanjo: "kanjoHum", kaitai: "kaitaiHum" };
const ROLLS: Partial<Record<HeroId, AirId>> = { kanjo: "kanjoRoll", kaitai: "kaitaiRoll" };
const SKIES = ["day", "dusk", "night"] as const;

const HUM = { own: -21, mate: -27, foe: -17, busy: 5, carry: 34, fades: 1.35 } as const;
const ROLL = { own: -14, mate: -21, foe: -14, full: 38 } as const;
const SKY = { db: -21, blend: 14 } as const;
const ALARM = { db: -25, full: 0.35 } as const;
const TRAIN = { db: -9, carry: 60, fades: 1.2 } as const;
const WIDE = { full: 25, most: 0.7 } as const;
const EASE = 0.12;
const SLOW = 1.5;
const FAINT = -60;

const gainOf = (db: number) => (db <= FAINT ? 0 : 10 ** (db / 20));

function panOf(x: number, z: number, ear: Ear): number {
  const far = gap(x, z, ear.x, ear.z);
  if (far < 1) return 0;
  const aside = ((x - ear.x) * ear.sideX + (z - ear.z) * ear.sideZ) / far;
  return clamp(aside, -1, 1) * Math.min(1, far / WIDE.full) * WIDE.most;
}

interface Engine {
  hum: Loop;
  roll: Loop | undefined;
  hero: HeroId;
  x: number;
  z: number;
  tick: number;
  speed: number;
}

export class Hums {
  readonly #tray: Tray;
  readonly #context: BaseAudioContext;
  readonly #engines = new Map<number, Engine>();
  #sky: Map<AirId, Loop> | undefined;
  #train: Loop | undefined;

  constructor(tray: Tray, context: BaseAudioContext) {
    this.#tray = tray;
    this.#context = context;
  }

  tend(scene: Heard, ear: Ear): void {
    for (const hero of scene.now.heroes) this.#engine(hero, scene, ear);
    this.#rolls(scene, ear);
    this.#air(scene);
  }

  #rolls({ now }: Heard, ear: Ear): void {
    this.#train ??= this.#tray.loop("trainRoll");
    if (!this.#train) return;
    const train = now.trains.find(({ run, pace }) => pace > 1 && run !== "wreck" && run !== "due");
    if (!train) {
      this.#set(this.#train, FAINT, EASE);
      return;
    }
    const { x, z } = besides(train, ear);
    const far = gap(x, z, ear.x, ear.z);
    const pace = train.pace / TRAIN_RULE.pace;
    const away = -20 * TRAIN.fades * Math.log10(Math.max(1, far / TRAIN.carry));
    this.#set(this.#train, TRAIN.db + away + 20 * Math.log10(pace), EASE);
    const at = this.#context.currentTime;
    this.#train.rate.setTargetAtTime(0.55 + 0.5 * pace, at, EASE);
    this.#train.pan.setTargetAtTime(panOf(x, z, ear), at, EASE);
  }

  hush(): void {
    const loops = [...this.#engines.values()].flatMap(({ hum, roll }) =>
      roll ? [hum, roll] : [hum],
    );
    if (this.#train) loops.push(this.#train);
    for (const loop of [...loops, ...(this.#sky?.values() ?? [])]) this.#set(loop, FAINT, SLOW);
  }

  #set({ gain }: Loop, db: number, secs: number): void {
    gain.setTargetAtTime(gainOf(db), this.#context.currentTime, secs);
  }

  #opened({ id, hero, x, z }: HeroState, tick: number): Engine | undefined {
    const known = this.#engines.get(id);
    if (known?.hero === hero) return known;
    known?.hum.source.stop();
    known?.roll?.source.stop();
    const hum = this.#tray.loop(HUMS[hero]);
    if (!hum) return undefined;
    const rolls = ROLLS[hero];
    const engine = { hum, roll: rolls && this.#tray.loop(rolls), hero, x, z, tick, speed: 0 };
    this.#engines.set(id, engine);
    return engine;
  }

  #engine(hero: HeroState, scene: Heard, ear: Ear): void {
    const engine = this.#opened(hero, scene.now.tick);
    if (!engine) return;
    const { x, z, mass, out, lift } = hero;
    const { tick } = scene.now;
    if (tick > engine.tick) {
      const speed = (gap(engine.x, engine.z, x, z) * TICKS) / (tick - engine.tick);
      engine.speed = mix(engine.speed, Math.min(speed, 90), 0.25);
      Object.assign(engine, { x, z, tick });
    }
    const bond = bondOf(scene, hero.id);
    const far = gap(x, z, ear.x, ear.z);
    const away = -20 * HUM.fades * Math.log10(Math.max(1, far / HUM.carry));
    const drive = clamp(engine.speed / ROLL.full, 0, 1.2);
    const alive = out === 0;
    const works = hero.act === "none" ? drive : 1;
    const at = this.#context.currentTime;
    const side = panOf(x, z, ear);
    const deep = 2 ** (deepOf(mass) / 12);
    const { hum, roll } = engine;
    const heavy = 4 * Math.log2(sizeOf(mass));
    this.#set(hum, alive ? HUM[bond] + away + HUM.busy * works + heavy : FAINT, EASE);
    hum.rate.setTargetAtTime(deep * (0.94 + 0.16 * works), at, EASE);
    hum.pan.setTargetAtTime(side, at, EASE);
    if (!roll) return;
    const rolls = alive && lift < 1 && drive > 0.06;
    this.#set(roll, rolls ? ROLL[bond] + away + 18 * Math.log10(drive) : FAINT, EASE);
    roll.rate.setTargetAtTime(deep * (0.6 + 0.45 * drive), at, EASE);
    roll.pan.setTargetAtTime(side, at, EASE);
  }

  #opensSky(): Map<AirId, Loop> | undefined {
    const loops = [...SKIES, "alarms" as const].map((id) => [id, this.#tray.loop(id)] as const);
    if (loops.some(([, loop]) => !loop)) return undefined;
    return new Map(loops.map(([id, loop]) => [id, loop!]));
  }

  #air({ now }: Heard): void {
    this.#sky ??= this.#opensSky();
    if (!this.#sky) return;
    const { clock } = now.flow;
    const share = (from: number) => clamp((clock - from) / SKY.blend + 0.5, 0, 1);
    const [dusk, night] = [share(DAY.dusk), share(DAY.night)];
    const levels = { day: 1 - dusk, dusk: dusk * (1 - night), night };
    for (const id of SKIES) {
      const level = levels[id];
      this.#set(this.#sky.get(id)!, level > 0 ? SKY.db + 20 * Math.log10(level) : FAINT, SLOW);
    }
    const fallen = now.town.reduce((sum, left) => sum + Number(left === 0), 0) / now.town.length;
    const wail = clamp(fallen / ALARM.full, 0, 1);
    const db = wail > 0 ? ALARM.db + 14 * Math.log10(wail) + 5 * night : FAINT;
    this.#set(this.#sky.get("alarms")!, db, SLOW);
  }
}
