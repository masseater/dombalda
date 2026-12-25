import type { SkyLook, V } from "#/render/index.ts";
import { clamp } from "#/math.ts";

export const HOURS = ["day", "dusk", "night"] as const;
export type Hour = (typeof HOURS)[number];

export interface HourLook extends SkyLook {
  exposure: number;
  around: number;
  lamps: number;
}

const day: HourLook = {
  zenith: 0x2b6cb0,
  mid: 0x8ab4d0,
  haze: 0xd6dfe0,
  ground: 0x9a9488,
  sun: 0xffecc6,
  sunPower: 7.2,
  sunDir: [-0.6, 0.42, 0.46],
  ambient: 0.55,
  half: 720,
  cloud: 0.85,
  cloudTint: 0xfffaf0,
  exposure: 0.98,
  around: 0.62,
  lamps: 0,
};

const dusk: HourLook = {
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
  cloudTint: 0xffe2bc,
  exposure: 1.12,
  around: 1.05,
  lamps: 0.55,
};

const glow: HourLook = {
  zenith: 0x24384f,
  mid: 0x707880,
  haze: 0xe8a878,
  ground: 0x57534f,
  sun: 0xff9a58,
  sunPower: 0,
  sunDir: [-0.64, 0.07, 0.62],
  ambient: 1.6,
  half: 420,
  cloud: 1,
  cloudTint: 0xd9946c,
  exposure: 1.35,
  around: 1.4,
  lamps: 0.95,
};

const night: HourLook = {
  zenith: 0x0a121c,
  mid: 0x233038,
  haze: 0x6a5e50,
  ground: 0x9a7549,
  sun: 0xc6d3e2,
  sunPower: 1.5,
  sunDir: [-0.45, 0.6, 0.5],
  ambient: 2.6,
  half: 440,
  cloud: 0.35,
  cloudTint: 0x57534e,
  exposure: 1.5,
  around: 1.7,
  lamps: 1,
};

export const LOOKS: Record<Hour, HourLook> = { day, dusk, night };

const DAWN = 0.01;
const SUNSET = 258;
const COURSE: readonly (readonly [number, HourLook])[] = [
  [0, { ...day, sunDir: [0.5, 0.8, 0.12] }],
  [DAWN, { ...day, sunDir: [-0.52, 0.56, 0.5] }],
  [84, day],
  [132, { ...dusk, sunDir: [-0.6, 0.32, 0.58] }],
  [222, { ...dusk, sunPower: 6, sunDir: [-0.64, 0.17, 0.62], haze: 0xffc892 }],
  [SUNSET, glow],
  [SUNSET, { ...glow, sun: night.sun, sunDir: night.sunDir }],
  [288, night],
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

function toned(a: number, b: number, t: number): number {
  const part = (at: number): number => Math.round(mix((a >> at) & 255, (b >> at) & 255, t)) << at;
  return part(16) | part(8) | part(0);
}

const TONES = ["zenith", "mid", "haze", "ground", "sun", "cloudTint"] as const;
const SIZES = ["sunPower", "ambient", "half", "cloud", "exposure", "around", "lamps"] as const;

export function lookAt(clock: number): HourLook {
  const next = COURSE.findIndex(([at]) => at > clock);
  if (next <= 0) return COURSE.at(next)![1];
  const [[from, a], [to, b]] = [COURSE[next - 1]!, COURSE[next]!];
  const t = clamp((clock - from) / (to - from), 0, 1);
  const tones = TONES.map((key) => [key, toned(a[key], b[key], t)]);
  const sizes = SIZES.map((key) => [key, mix(a[key], b[key], t)]);
  const sunDir = a.sunDir.map((each, i) => mix(each, b.sunDir[i]!, t)) as V;
  return { ...a, ...Object.fromEntries([...tones, ...sizes]), sunDir };
}
