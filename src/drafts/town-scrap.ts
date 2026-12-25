import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("town-scrap", k);
  return b.put("root", k.block(3.6, 1.6, 3, k.paint({ color: 0x9c968a, rough: 0.7 }), 0.12));
};

export default draft;
