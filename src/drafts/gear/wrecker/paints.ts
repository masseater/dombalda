import type { Kit } from "#/forge/index.ts";

export function paintsOf(k: Kit) {
  return {
    body: k.paint({ color: 0xeeeeee, rough: 0.5, team: "first" }),
    deep: k.paint({ color: 0xb6b6b6, rough: 0.56, team: "first" }),
    pale: k.paint({ color: 0xececec, rough: 0.52, team: "second" }),
    lamp: k.paint({ color: 0xbfbfbf, rough: 0.35, glow: 1, beam: 0.5, team: "lamp" }),
    work: k.paint({ color: 0xffe2b4, rough: 0.25, glow: 1.6, beam: 2 }),
    amber: k.paint({ color: 0xff8f12, rough: 0.25, glow: 0.8 }),
    fire: k.paint({ color: 0xff6a14, rough: 0.6, glow: 4 }),
    frame: k.paint({ color: 0x2e3135, rough: 0.55, metal: 0.4 }),
    tread: k.paint({ color: 0x4a4640, rough: 0.5, metal: 0.62 }),
    fang: k.paint({ color: 0xd9d5c9, rough: 0.34, metal: 0.55 }),
    worn: k.paint({ color: 0x9d978c, rough: 0.36, metal: 0.86 }),
    cast: k.paint({ color: 0x5f5b55, rough: 0.5, metal: 0.66 }),
    forged: k.paint({ color: 0x6e6862, rough: 0.6, metal: 0.44 }),
    chrome: k.paint({ color: 0xe6e9ec, rough: 0.1, metal: 1 }),
    pipe: k.paint({ color: 0x9ea2a5, rough: 0.42, metal: 0.66 }),
    rubber: k.paint({ color: 0x17181a, rough: 0.82 }),
    void: k.paint({ color: 0x0b0c0d, rough: 0.9 }),
    glass: k.paint({ color: 0x0f1518, rough: 0.07, metal: 0.2 }),
    yellow: k.paint({ color: 0xe9ad12, rough: 0.55 }),
    orange: k.paint({ color: 0xd9541a, rough: 0.6 }),
    rust: k.paint({ color: 0x6a4029, rough: 0.9 }),
    concrete: k.paint({ color: 0xa39f96, rough: 0.95 }),
    cloth: k.paint({ color: 0xb9c2c6, rough: 0.92 }),
    wood: k.paint({ color: 0x9a7a4d, rough: 0.88 }),
    white: k.paint({ color: 0xf2f1ec, rough: 0.55 }),
  };
}

export type Paints = ReturnType<typeof paintsOf>;
