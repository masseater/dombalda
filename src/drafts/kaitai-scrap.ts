import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";
import { paintsOf } from "./gear/wrecker/paints.ts";
import { WRECKS } from "./gear/wrecker/wreck.ts";

const APART = 9;

const draft: Draft = (k) => {
  const b = new Blueprint("kaitai-scrap", k);
  b.wear = 0.7;
  b.hollow = true;
  b.shading = { rounds: 0 };
  const p = paintsOf(k);
  Object.entries(WRECKS).forEach(([name, wreck], i) =>
    b.joint(name, "root", [0, 0, i * APART]).put(name, wreck(k, p)),
  );
  return b;
};

export default draft;
