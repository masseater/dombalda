import { Blueprint } from "#/forge/index.ts";
import type { Draft, V3 } from "#/forge/index.ts";
import { LONG } from "./gear/container.ts";
import { gaping } from "./gear/harbor/cargo.ts";
import { buckled, crushed } from "./gear/harbor/crush.ts";
import { dressed } from "./gear/harbor/livery.ts";

const SPILT: readonly { at: V3; turn: V3; size: V3 }[] = [
  { at: [3.5, -1, 0.5], turn: [8, 24, -6], size: [0.9, 0.7, 1.1] },
  { at: [3.1, -0.9, -0.5], turn: [-14, -18, 12], size: [0.8, 0.8, 0.8] },
  { at: [4.3, -1.15, -0.2], turn: [0, 51, 0], size: [1, 0.5, 0.8] },
  { at: [3.4, -0.35, 0.3], turn: [22, 8, 31], size: [0.8, 0.6, 0.7] },
];

const draft: Draft = (k) => {
  const b = new Blueprint("futo-scrap", k);
  b.wear = 0.85;
  const paper = k.paint({ color: 0xa57d4e, rough: 0.9 });
  const box = { long: LONG.twenty, ...dressed(k, "futo", LONG.twenty, 480117) };
  return b.put(
    "root",
    crushed(gaping(k, box, 118), buckled, k.fine ? 1.6 : 9),
    ...SPILT.map(({ at, turn, size }) =>
      k
        .block(...size, paper, 0.04, 0.1)
        .turn(...turn)
        .at(...at),
    ),
  );
};

export default draft;
