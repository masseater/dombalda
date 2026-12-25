import { MARK } from "#/rules/index.ts";
import type { Stance } from "./stance.ts";

const BLOWS = ["attack0", "attack1", "attack2"] as const;
const LOOSE = ["flung", "down", "held", "stun"] as const;

export type Scene =
  | (typeof BLOWS)[number]
  | (typeof LOOSE)[number]
  | "a"
  | "b"
  | "ult"
  | "leap"
  | "calm"
  | "dead";

function sceneOf({ act, step, marks, fallen, out }: Stance): Scene {
  if (out > 0 || fallen > 0) return "dead";
  for (const mark of LOOSE) if (marks & MARK[mark]) return mark;
  if (act === "none") return "calm";
  if (act === "eat") return "attack0";
  return act === "attack" ? BLOWS[step % BLOWS.length]! : act;
}

export class Playhead {
  scene: Scene = "calm";
  at = 0;
  #was = -1;

  play(stance: Stance, secs: number): void {
    const scene = sceneOf(stance);
    const cut = scene !== this.scene;
    this.scene = scene;
    this.#was = cut ? -1 : this.at;
    if (scene === "dead") this.at = stance.fallen;
    else if (scene === "calm" || LOOSE.some((each) => each === scene))
      this.at = cut ? 0 : this.at + secs;
    else this.at = stance.since;
  }

  stop(): void {
    this.scene = "calm";
  }

  hits(at: number): boolean {
    return this.#was < at && this.at >= at;
  }

  every(gap: number): boolean {
    return Math.floor(this.#was / gap) < Math.floor(this.at / gap);
  }

  within(from: number, to: number): boolean {
    return this.at > from && this.at < to;
  }
}
