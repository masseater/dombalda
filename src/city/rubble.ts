import { mix, normalize, smoothstep, step, texture, vec2, vec3 } from "three/tsl";
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RepeatWrapping,
  UnsignedByteType,
} from "three/webgpu";
import { f1, f2, f3, f4 } from "#/render/index.ts";
import type { F1, F2, F3 } from "#/render/index.ts";
import { diceOf } from "#/rules/index.ts";

const SIZE = 512;
const TILE = 8;
const LARGE = 2.7;
const CHUNKS = 2600;
const HOLLOW = 9;

const wrap = (n: number): number => (n + SIZE * 4) % SIZE;

function blurred(from: Float32Array, step: 1 | 512): Float32Array {
  const into = new Float32Array(SIZE * SIZE);
  const other = step === 1 ? SIZE : 1;
  for (let row = 0; row < SIZE; row++) {
    let sum = 0;
    const at = (n: number): number => from[row * other + wrap(n) * step]!;
    for (let n = -HOLLOW; n <= HOLLOW; n++) sum += at(n);
    for (let n = 0; n < SIZE; n++) {
      into[row * other + n * step] = sum / (HOLLOW * 2 + 1);
      sum += at(n + HOLLOW + 1) - at(n - HOLLOW);
    }
  }
  return into;
}

const sheetOf = (texels: Uint8Array): DataTexture => {
  const t = new DataTexture(texels, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
};

function strewn(): { paint: DataTexture; relief: DataTexture } {
  const dice = diceOf(90210);
  const high = new Float32Array(SIZE * SIZE);
  const paint = new Uint8Array(SIZE * SIZE * 4);
  const relief = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    paint.set([104, 0, 0, 0], i * 4);
    relief.set([128, 128, 255, 255], i * 4);
  }
  for (let n = 0; n < CHUNKS; n++) {
    const far = 4 + 40 * dice.next() ** 4;
    const stretch = dice.between(1, 1.8);
    const turn = dice.between(0, Math.PI * 2);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const sides = 4 + Math.floor(dice.next() * 3);
    const edges = Array.from({ length: sides }, (_, k) => {
      const a = ((k + dice.between(-0.3, 0.3)) / sides) * Math.PI * 2;
      return [Math.cos(a), Math.sin(a), dice.between(0.62, 0.95)] as const;
    });
    const [tu, tv] = [dice.between(-0.6, 0.6), dice.between(-0.6, 0.6)];
    const base = dice.between(0.08, 0.74);
    const steep = 0.06 + (far / 44) * 0.2;
    const kind = dice.next();
    const tone = kind > 0.965 ? 62 : dice.between(152, 216);
    const [wall, accent] = [kind < 0.2 ? 255 : 0, kind > 0.93 && kind <= 0.965 ? 255 : 0];
    const [px, py] = [dice.next() * SIZE, dice.next() * SIZE];
    const reach = Math.ceil(far * stretch);
    const [lx, ly] = [tu * c - tv * s, tu * s + tv * c];
    for (let y = -reach; y <= reach; y++)
      for (let x = -reach; x <= reach; x++) {
        const u = (x * c + y * s) / (far * stretch);
        const v = ((y * c - x * s) * stretch) / far;
        let out = -1;
        for (const [ex, ey, r] of edges) out = Math.max(out, u * ex + v * ey - r);
        if (out > 0) continue;
        const i = wrap(Math.floor(py + y)) * SIZE + wrap(Math.floor(px + x));
        const rise = base + (tu * u + tv * v) * steep;
        if (rise <= high[i]!) continue;
        high[i] = rise;
        const rim = out > -0.14 ? 1.14 : 1;
        paint.set([Math.min(255, tone * rim), wall, accent, Math.min(255, rise * 270)], i * 4);
        relief.set([128 - lx * 125, 128 - ly * 125], i * 4);
      }
  }
  const around = blurred(blurred(high, 1), SIZE);
  for (let i = 0; i < SIZE * SIZE; i++)
    relief[i * 4 + 2] = Math.min(255, Math.max(50, 175 + (high[i]! - around[i]!) * 620));
  return { paint: sheetOf(paint), relief: sheetOf(relief) };
}

let made: ReturnType<typeof strewn> | undefined;

export interface Rubble {
  color: F3;
  normal: F3;
  high: F1;
  ao: F1;
}

export function rubbleAt(at: F2, tint: F3): Rubble {
  made ??= strewn();
  const small = f2(at.div(TILE));
  const large = f2(
    vec2(at.y.negate(), at.x)
      .div(TILE * LARGE)
      .add(0.37),
  );
  const read = (sheet: DataTexture, where: F2) => f4(f4(texture(sheet, where)).toVar());
  const [a, b] = [read(made.paint, small), read(made.paint, large)];
  const [c, d] = [read(made.relief, small), read(made.relief, large)];
  const over = f1(step(a.w, b.w.mul(1.08).sub(0.1)).toVar());
  const ink = f4(mix(a, b, over).toVar());
  const lean = mix(c.xy.mul(2).sub(1), vec2(d.y.mul(2).sub(1), d.x.mul(-2).add(1)), over);
  const grey = vec3(0.43, 0.41, 0.37);
  const stone = mix(grey, mix(grey, tint, 0.65), ink.y);
  const shade = f1(mix(c.z, d.z, over).toVar());
  const deep = smoothstep(0.24, 0.78, shade).mul(0.62).add(0.38);
  const color = mix(stone, vec3(0.27, 0.14, 0.095), ink.z).mul(ink.x.mul(1.1).add(0.12));
  return {
    color: f3(color.mul(deep)),
    normal: f3(normalize(vec3(lean.x, 1, lean.y))),
    high: f1(ink.w),
    ao: shade,
  };
}
