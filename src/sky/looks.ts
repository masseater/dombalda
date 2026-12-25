import type { SkyLook } from "#/render/index.ts";

export const HOURS = ["day", "dusk", "night"] as const;
export type Hour = (typeof HOURS)[number];

export const LOOKS: Record<Hour, SkyLook> = {
  day: {
    zenith: 0x1f66b4,
    mid: 0x7fb6dd,
    haze: 0xe6ecec,
    ground: 0x9a968e,
    sun: 0xfff3dc,
    sunPower: 5,
    sunDir: [-0.4, 0.55, 0.52],
    ambient: 0.45,
    half: 620,
    cloud: 0.75,
  },
  dusk: {
    zenith: 0x35538f,
    mid: 0xd9a184,
    haze: 0xffc98a,
    ground: 0x7a6a66,
    sun: 0xffb469,
    sunPower: 5.4,
    sunDir: [-0.25, 0.27, 0.8],
    ambient: 0.42,
    half: 420,
    cloud: 0.9,
  },
  night: {
    zenith: 0x070d1c,
    mid: 0x14233c,
    haze: 0x2c3f58,
    ground: 0x1b1d24,
    sun: 0xb9cdf0,
    sunPower: 1.3,
    sunDir: [-0.35, 0.6, 0.45],
    ambient: 0.3,
    half: 420,
    cloud: 0.5,
  },
};
