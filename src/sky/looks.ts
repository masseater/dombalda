import type { SkyLook } from "#/render/index.ts";

export const HOURS = ["day", "dusk", "night"] as const;
export type Hour = (typeof HOURS)[number];

export interface HourLook extends SkyLook {
  exposure: number;
  around: number;
  lamps: number;
}

export const LOOKS: Record<Hour, HourLook> = {
  day: {
    zenith: 0x3b78b8,
    mid: 0x9fc0d6,
    haze: 0xeeeeea,
    ground: 0xaba598,
    sun: 0xfff0d4,
    sunPower: 5.2,
    sunDir: [-0.55, 0.46, 0.55],
    ambient: 1.1,
    half: 640,
    cloud: 0.85,
    exposure: 1.08,
    around: 1,
    lamps: 0,
  },
  dusk: {
    zenith: 0x4f74aa,
    mid: 0xa9b0c0,
    haze: 0xffdcae,
    ground: 0x8a8480,
    sun: 0xffb670,
    sunPower: 7.2,
    sunDir: [-0.62, 0.25, 0.6],
    ambient: 1.1,
    half: 460,
    cloud: 1,
    exposure: 1.12,
    around: 1.05,
    lamps: 0.55,
  },
  night: {
    zenith: 0x0d1830,
    mid: 0x2a3f60,
    haze: 0x55607a,
    ground: 0x3a3a42,
    sun: 0xbfd2f5,
    sunPower: 2.1,
    sunDir: [-0.45, 0.6, 0.5],
    ambient: 2.6,
    half: 440,
    cloud: 0.35,
    exposure: 1.5,
    around: 1.7,
    lamps: 1,
  },
};
