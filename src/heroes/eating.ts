import type { Move } from "#/rules/index.ts";

export const eating = (name: string): Move => ({
  name,
  cool: 0,
  windup: 0.28,
  hold: 0.3,
  recover: 0.32,
  pace: 0,
  aim: "ahead",
  reach: 12,
  lunge: 16,
  uses: [],
  release(verbs, by) {
    verbs.bite(by, { harm: 110, mouth: 0.5 });
  },
});
