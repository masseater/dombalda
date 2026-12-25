import type { Kit } from "#/forge/index.ts";

export const railPaints = (k: Kit) => ({
  steel: k.paint({ color: 0xd2d3d1, rough: 0.36, metal: 0.72 }),
  ribbed: k.paint({ color: 0xb9bcbb, rough: 0.4, metal: 0.74 }),
  torn: k.paint({ color: 0xe8e6e0, rough: 0.27, metal: 0.8 }),
  first: k.paint({ color: 0xe6e6e6, rough: 0.42, team: "first" }),
  second: k.paint({ color: 0xf2f2f2, rough: 0.45, team: "second" }),
  lamp: k.paint({ color: 0xffffff, rough: 0.3, glow: 1.25, team: "lamp" }),
  beam: k.paint({ color: 0xfff1d6, rough: 0.2, glow: 1.7 }),
  pane: k.paint({ color: 0xffe9c0, rough: 0.12, glow: 0.72 }),
  glass: k.paint({ color: 0x15191c, rough: 0.07 }),
  trim: k.paint({ color: 0x1b1e20, rough: 0.55 }),
  roof: k.paint({ color: 0x74787a, rough: 0.82 }),
  cooler: k.paint({ color: 0x868c8b, rough: 0.62 }),
  vent: k.paint({ color: 0x25292b, rough: 0.7, metal: 0.4 }),
  rubber: k.paint({ color: 0x1c1e20, rough: 0.9 }),
  pleat: k.paint({ color: 0x565a59, rough: 0.88 }),
  frame: k.paint({ color: 0x53585b, rough: 0.66, metal: 0.2 }),
  iron: k.paint({ color: 0x3b3a38, rough: 0.62, metal: 0.6 }),
  tread: k.paint({ color: 0xb4b2ae, rough: 0.26, metal: 0.9 }),
  grime: k.paint({ color: 0x2c2b2a, rough: 0.8 }),
  mark: k.paint({ color: 0xd8a515, rough: 0.5 }),
  sleeper: k.paint({ color: 0x5b4636, rough: 0.92 }),
  copper: k.paint({ color: 0xa65a34, rough: 0.42, metal: 0.8 }),
  insulator: k.paint({ color: 0x7c3d28, rough: 0.28 }),
  wall: k.paint({ color: 0xd6d0c1, rough: 0.7 }),
  floor: k.paint({ color: 0x5d5a58, rough: 0.75 }),
  seat: k.paint({ color: 0x8c1a24, rough: 0.95 }),
  hot: k.paint({ color: 0xff5a1e, rough: 0.8, glow: 0.75 }),
});

export type RailPaints = ReturnType<typeof railPaints>;
