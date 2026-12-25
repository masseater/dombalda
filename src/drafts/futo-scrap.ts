import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";
import { WRECKS } from "./gear/harbor/wreck.ts";

const APART = 9;

const draft: Draft = (k) => {
  const b = new Blueprint("futo-scrap", k);
  b.wear = 0.64;
  b.hollow = true;
  b.shading = { rounds: 0 };
  Object.entries(WRECKS).forEach(([name, wreck], i) =>
    b.joint(name, "root", [0, 0, i * APART]).put(name, wreck(k)),
  );
  return b;
};

export default draft;
