import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";
import { container, LONG } from "./gear/container.ts";
import { dressed } from "./gear/harbor/livery.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("futo-shot", k);
  b.wear = 0.6;
  const box = { long: LONG.forty, ...dressed(k, "futo", LONG.forty, 480213) };
  return b.put("root", container(k, box));
};

export default draft;
