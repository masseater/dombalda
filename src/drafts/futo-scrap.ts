import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("futo-scrap", k);
  return b.put("root", k.block(6, 2.6, 2.4, k.paint({ color: 0xb98a3a, rough: 0.7 }), 0.12));
};

export default draft;
