import type { Cue, HeroState, OwnState, Snapshot } from "#/rules/index.ts";

export interface Scene {
  was: Snapshot;
  now: Snapshot;
  share: number;
  tick: number;
  you: number;
  me: (HeroState & OwnState) | undefined;
  cues: Cue[];
}
