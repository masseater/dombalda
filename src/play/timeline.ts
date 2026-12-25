import { mix, mixTurn } from "#/math.ts";
import type { Frame } from "#/net/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { Cue, HeroState, MobState, ShotState, Snapshot } from "#/rules/index.ts";

const STEP = 1000 / TICKS;

interface Kept {
  frame: Frame;
  at: number;
  heard: boolean;
}

export interface Moment {
  tick: number;
  now: Snapshot;
  heroes: HeroState[];
  mobs: MobState[];
  shots: ShotState[];
  cues: Cue[];
}

function between<T extends { id: number; x: number; z: number }>(
  from: readonly T[],
  to: readonly T[],
  share: number,
  blend: (a: T, b: T, share: number) => T,
): T[] {
  const old = new Map(from.map((each) => [each.id, each]));
  return to.map((next) => {
    const before = old.get(next.id);
    return before ? blend(before, next, share) : next;
  });
}

function blendHero(a: HeroState, b: HeroState, share: number): HeroState {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 9) return share < 0.5 ? a : b;
  return {
    ...b,
    x: mix(a.x, b.x, share),
    z: mix(a.z, b.z, share),
    lift: mix(a.lift, b.lift, share),
    face: mixTurn(a.face, b.face, share),
  };
}

function blendMob(a: MobState, b: MobState, share: number): MobState {
  return { ...b, x: mix(a.x, b.x, share), z: mix(a.z, b.z, share) };
}

export class Timeline {
  #kept: Kept[] = [];
  #offs: number[] = [];
  #play = -1;
  #last = 0;
  #delay = STEP * 2;

  push(frame: Frame, at: number): void {
    this.#kept.push({ frame, at, heard: false });
    this.#offs.push(at - frame.snapshot.tick * STEP);
    if (this.#offs.length > 90) this.#offs.shift();
    while (this.#kept.length > 40) this.#kept.shift();
  }

  get delay(): number {
    return this.#delay;
  }

  at(now: number): Moment | undefined {
    const newest = this.#kept.at(-1);
    if (!newest) return undefined;
    const base = Math.min(...this.#offs);
    const late = this.#offs.map((off) => off - base).sort((a, b) => a - b);
    const jitter = late[Math.floor(late.length * 0.94)] ?? 0;
    const wanted = Math.min(260, STEP * 1.25 + jitter);
    const spent = Math.min(100, now - this.#last);
    this.#last = now;
    this.#delay += (wanted - this.#delay) * Math.min(1, spent * 0.002);
    const goal = (now - base - this.#delay) / STEP;
    if (this.#play < 0 || Math.abs(goal - this.#play) > 10) this.#play = goal;
    else {
      this.#play += spent / STEP;
      this.#play += (goal - this.#play) * Math.min(1, spent * 0.006);
    }
    return this.#moment(this.#play);
  }

  #moment(play: number): Moment {
    const kept = this.#kept;
    let at = kept.length - 1;
    while (at > 0 && kept[at]!.frame.snapshot.tick > play) at--;
    const a = kept[at]!.frame.snapshot;
    const b = kept[Math.min(at + 1, kept.length - 1)]!.frame.snapshot;
    const share =
      b.tick > a.tick ? Math.min(1, Math.max(0, (play - a.tick) / (b.tick - a.tick))) : 0;
    const cues: Cue[] = [];
    for (const each of kept) {
      if (each.heard || each.frame.snapshot.tick > play + 0.01) continue;
      each.heard = true;
      cues.push(...each.frame.snapshot.cues);
    }
    const seen = share > 0 ? b : a;
    return {
      tick: Math.max(0, mix(a.tick, b.tick, share)),
      now: seen,
      heroes: between(a.heroes, seen.heroes, share, blendHero),
      mobs: between(a.mobs, seen.mobs, share, blendMob),
      shots: seen.shots.map((shot) => {
        if (!shot.homing) {
          const gone = (shot.speed * Math.max(0, play - shot.born)) / TICKS;
          return {
            ...shot,
            x: shot.x + Math.cos(shot.face) * gone,
            z: shot.z + Math.sin(shot.face) * gone,
          };
        }
        const before = a.shots.find((each) => each.id === shot.id);
        return before
          ? { ...shot, x: mix(before.x, shot.x, share), z: mix(before.z, shot.z, share) }
          : shot;
      }),
      cues,
    };
  }
}
