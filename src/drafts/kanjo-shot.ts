import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("kanjo-shot", k);
  return b.put("root", k.block(19.5, 3.4, 2.9, k.paint({ color: 0xc9ccce, rough: 0.7 }), 0.12));
};

export default draft;
