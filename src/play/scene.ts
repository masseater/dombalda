import { clamp, mix, mixTurn } from "#/math.ts";
import { FLOW, HERO, MOB, POT, SHOT, TICKS } from "#/rules/index.ts";
import type {
  Arena,
  Cue,
  FlowState,
  HeroState,
  MobState,
  OwnState,
  PostState,
  ShotState,
  ZoneState,
} from "#/rules/index.ts";
import type { Moment } from "./timeline.ts";

export interface Scene {
  arena: Arena;
  tick: number;
  you: number;
  me: (HeroState & OwnState) | undefined;
  flow: FlowState;
  heroes: HeroState[];
  mobs: MobState[];
  shots: ShotState[];
  zones: ZoneState[];
  posts: PostState[];
  soup: Uint8Array;
  cues: Cue[];
}

interface Rowed<T> {
  readonly count: number;
  unpack(n: number, into?: object): T;
  part(n: number, place: number): number;
  find(id: number): number;
}

interface Placed {
  id: number;
  x: number;
  z: number;
}

const JUMP = 3;
const LIFT = HERO.place("lift");
const FACE = HERO.place("face");
const AT = {
  heroes: { x: HERO.place("x"), z: HERO.place("z") },
  mobs: { x: MOB.place("x"), z: MOB.place("z") },
  shots: { x: SHOT.place("x"), z: SHOT.place("z") },
} as const;

class Pool<T extends object> {
  readonly #made: T[] = [];
  readonly shown: T[] = [];

  fill(rows: Rowed<T>): T[] {
    this.shown.length = rows.count;
    for (let n = 0; n < rows.count; n++)
      this.shown[n] = rows.unpack(n, (this.#made[n] ??= {} as T));
    return this.shown;
  }
}

function slide(
  state: Placed,
  rows: Rowed<unknown>,
  at: { x: number; z: number },
  share: number,
): number {
  const n = rows.find(state.id);
  if (n < 0) return -1;
  const x = rows.part(n, at.x);
  const z = rows.part(n, at.z);
  const jumped = (x - state.x) ** 2 + (z - state.z) ** 2 > JUMP * JUMP;
  const way = jumped ? (share < 0.5 ? 0 : 1) : share;
  state.x = mix(x, state.x, way);
  state.z = mix(z, state.z, way);
  return n;
}

export class Slate {
  readonly #heroes = new Pool<HeroState>();
  readonly #mobs = new Pool<MobState>();
  readonly #shots = new Pool<ShotState>();
  readonly #zones = new Pool<ZoneState>();
  readonly #posts = new Pool<PostState>();
  readonly #flow = {} as FlowState;
  readonly me = {} as HeroState & OwnState;

  draw({ from, to, share, tick, cues }: Moment, you: number): Scene {
    const now = share > 0 ? to : from;
    const heroes = this.#heroes.fill(now.heroes);
    const mobs = this.#mobs.fill(now.mobs);
    const shots = this.#shots.fill(now.shots);
    const turned = clamp(share, 0, 1);
    for (const hero of heroes) {
      const n = slide(hero, from.heroes, AT.heroes, share);
      if (n < 0) continue;
      hero.lift = mix(from.heroes.part(n, LIFT), hero.lift, turned);
      hero.face = mixTurn(from.heroes.part(n, FACE), hero.face, turned);
    }
    for (const mob of mobs) slide(mob, from.mobs, AT.mobs, share);
    for (const shot of shots)
      if (shot.homing) slide(shot, from.shots, AT.shots, share);
      else {
        const gone = (shot.speed * Math.max(0, tick - shot.born)) / TICKS;
        shot.x += Math.cos(shot.face) * gone;
        shot.z += Math.sin(shot.face) * gone;
      }
    return {
      arena: POT,
      tick,
      you,
      me: undefined,
      flow: FLOW.unpack(now.flow, 0, this.#flow),
      heroes,
      mobs,
      shots,
      zones: this.#zones.fill(now.zones),
      posts: this.#posts.fill(now.posts),
      soup: now.soup,
      cues,
    };
  }
}
