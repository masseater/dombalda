import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("futo", k);
  const main = k.paint({ color: 0xc8c8c8, rough: 0.6, team: "first" });
  const dark = k.paint({ color: 0x24272b, rough: 0.7 });
  b.joint("head", "root", [6, 21, 0]).joint("tail", "root", [-7, 13, 0]);
  b.pair("arm", "root", [1, 18, 11]).pair("foot", "root", [-2, 8, 4]);
  b.put("root", k.block(9, 12, 15, main, 0.4).at(0, 14, 0));
  b.put("head", k.block(7, 5, 6, main, 0.3));
  b.put("tail", k.block(9, 3, 3, dark, 0.3).at(-3, 0, 0));
  b.both("arm", k.block(6, 18, 5, main, 0.3).at(0, -8, 0));
  b.both("foot", k.block(6, 8, 5, dark, 0.3).at(0, -4, 0));
  b.spot("head", "head", [0, 2, 0]).spot("jaw", "head", [4, -2, 0]);
  b.spot("chest", "root", [4, 15, 0]).spot("back", "root", [-4, 19, 0]);
  b.spot("fistR", "armR", [0, -16, 0]).spot("fistL", "armL", [0, -16, 0]);
  b.spot("footR", "footR", [0, -8, 0]).spot("footL", "footL", [0, -8, 0]);
  return b.spot("tail", "tail", [-7, 0, 0]);
};

export default draft;
