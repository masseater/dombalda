import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("kaitai-scrap", k);
  return b.put("root", k.block(4, 1.6, 2, k.paint({ color: 0xd9a21b, rough: 0.7 }), 0.12));
};

export default draft;
