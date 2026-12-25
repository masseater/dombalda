import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";
import { WRECKS } from "./gear/railway/wreckage.ts";

const APART = 9;

const draft: Draft = (k) => {
  const b = new Blueprint("kanjo-scrap", k);
  b.wear = 0.55;
  return WRECKS.reduce(
    (all, wreck, i) => all.joint(wreck.name, "root", [0, 0, i * APART]).put(wreck.name, wreck(k)),
    b,
  );
};

export default draft;
