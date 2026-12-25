import { clamp } from "#/math.ts";
import { lin, type V } from "#/render/index.ts";
import type { Clouds, Mass } from "./clouds.ts";
import type { Dice } from "./dice.ts";
import { BOOK } from "./plume.ts";
import { MARK, type Scars } from "./scars.ts";
import type { Stand } from "./stand.ts";

export type Tone = "concrete" | "earth" | "rust" | "smoke" | "steam";

export interface Puff {
  x: number;
  y: number;
  z: number;
  size: number;
  driftX?: number;
  driftY?: number;
  driftZ?: number;
  secs?: number;
  tone?: Tone;
}

export interface Blaze {
  x: number;
  y: number;
  z: number;
  size: number;
  secs?: number;
}

interface Matter {
  tint: V;
  secs: number;
  thick: number;
  lift: number;
}

const MATTER: Record<Tone, Matter> = {
  concrete: { tint: lin(0xb9ae9c), secs: 3.2, thick: 0.95, lift: 0.5 },
  earth: { tint: lin(0x9a8469), secs: 2.2, thick: 0.8, lift: 0.3 },
  rust: { tint: [0.15, 0.098, 0.066], secs: 1, thick: 0.72, lift: 0.8 },
  smoke: { tint: [0.055, 0.051, 0.048], secs: 4.2, thick: 0.95, lift: 3 },
  steam: { tint: [0.72, 0.75, 0.78], secs: 1.7, thick: 0.55, lift: 2.4 },
};

const GREY = lin(0xa3a09a);
const SOIL = lin(0x6e5a45);
const ROLLING = [11, 20] as const;
const LONGEST = 2.2;
const TOWERING = 18;
const KNEE = 6.5;
const BRIEF = 1;
const BROAD = 16;
const LINGERING = 0.42;
const FLAMING = [0.18, 0.32] as const;
const SOOTY = [0.25, 0.6] as const;

const mixed = (a: V, b: V, t: number, k: number): V => [
  (a[0] + (b[0] - a[0]) * t) * k,
  (a[1] + (b[1] - a[1]) * t) * k,
  (a[2] + (b[2] - a[2]) * t) * k,
];

interface Fresh {
  puff: Puff;
  left: number;
}

const FRESH = 0.1;

export class Masses {
  readonly #fresh: Fresh[] = [];
  readonly #clouds: Clouds;
  readonly #scars: Scars;
  readonly #stand: Stand;
  readonly #dice: Dice;

  constructor(clouds: Clouds, scars: Scars, stand: Stand, dice: Dice) {
    this.#clouds = clouds;
    this.#scars = scars;
    this.#stand = stand;
    this.#dice = dice;
  }

  step(secs: number): void {
    for (const each of this.#fresh) each.left -= secs;
    while (this.#fresh[0] && this.#fresh[0].left <= 0) this.#fresh.shift();
  }

  #crowded({ x, y, z, size, tone }: Puff): boolean {
    return this.#fresh.some(
      ({ puff }) =>
        puff.tone === tone &&
        puff.size > size * 0.6 &&
        Math.hypot(puff.x - x, puff.y - y, puff.z - z) < size * 0.4,
    );
  }

  puff(puff: Puff): void {
    if (this.#crowded(puff)) return;
    this.#fresh.push({ puff, left: FRESH });
    const { x, z, size, secs = BRIEF } = puff;
    const calm = size < TOWERING && this.#stand.amid(x, z);
    this.#blow(calm ? { ...puff, size: Math.min(size, KNEE), secs: Math.min(secs, BRIEF) } : puff);
  }

  #blow({
    x,
    y,
    z,
    size,
    driftX = 0,
    driftY = 0,
    driftZ = 0,
    secs,
    tone = "concrete",
  }: Puff): void {
    const dice = this.#dice;
    const { tint, thick, lift, secs: usual } = MATTER[tone];
    const long = secs ?? usual + size * 0.06;
    const mass = size < 9 ? undefined : { heart: [x, y, z] as V, reach: size };
    if (size > 5) this.#scars.veil(x, Math.max(y, size * 0.35), z, size, long, thick * 0.9);
    if (size > 18 && tone === "concrete") this.#scars.add(MARK.powder, x, z, size * 1.35);
    const low = y < size * 0.6 && size > 3 && (tone === "concrete" || tone === "earth");
    if (low) this.ring(x, z, size * 0.9, tone, long, mass);
    if (low && y < size * 0.2 && size < 12) return;
    const count = size < 9 ? 2 : clamp(Math.round(1.5 + size * 0.13), 3, 8);
    for (let i = 0; i < count; i++) {
      const [dx, dy, dz] = dice.way(0.75);
      const far = i ? size * dice.roll(0.3, 0.7) : 0;
      const half = size * (i ? dice.roll(0.6, 0.95) : size < 9 ? 1.25 : 1.05);
      const off: V = [dx * far, Math.abs(dy) * far, dz * far];
      const push = i ? 1.2 : 0.15;
      this.#clouds.add({
        at: [
          x + off[0] * 0.5 + driftX * 0.03,
          Math.max(half * 0.42, y + off[1] * 0.5),
          z + off[2] * 0.5 + driftZ * 0.03,
        ],
        way: [driftX + off[0] * push, driftY + off[1] * push, driftZ + off[2] * push],
        book: BOOK.burst,
        size: half,
        secs: long * dice.roll(0.75, 1.15),
        tint: mixed(tint, GREY, tone === "concrete" ? dice.roll(0, 0.7) : 0, dice.roll(0.9, 1.08)),
        thick,
        lift,
        drag: 2.2,
        from: dice.roll(...ROLLING),
        rush: 2.2,
        delay: i ? dice.roll(0, 0.09) : 0,
        ...(mass && { mass }),
      });
    }
  }

  gush([x, , z]: V, [wx, wy, wz]: V, size: number): void {
    const dice = this.#dice;
    const { tint, thick } = MATTER.earth;
    for (let i = 0; i < 3; i++) {
      const [dx, , dz] = dice.way();
      const half = size * dice.roll(0.5, 1);
      this.#clouds.add({
        at: [x + dx * size * 0.7, half * 0.3, z + dz * size * 0.7],
        way: [wx + dx * 5, wy * dice.roll(0.5, 1), wz + dz * 5],
        book: BOOK.burst,
        size: half,
        grow: 0.55,
        secs: dice.roll(0.8, 1.3),
        tint: mixed(tint, SOIL, dice.roll(0.2, 0.8), 1),
        thick,
        from: dice.roll(...ROLLING),
        drag: 2.4,
        lift: -9,
        hold: 0.34,
      });
    }
  }

  ring(x: number, z: number, reach: number, tone: Tone, secs: number, mass?: Mass): void {
    const dice = this.#dice;
    const { tint, thick } = MATTER[tone];
    const grey = tone === "concrete" ? 0.5 : 0;
    const both = {
      thick: thick * 0.85,
      hold: LINGERING,
      rush: 2.2,
      ...(mass && { mass }),
    };
    this.#clouds.add({
      ...both,
      at: [x, 0.05, z],
      book: BOOK.gust,
      size: reach * (reach < BROAD ? 1.2 : 0.95),
      grow: 0.3,
      secs: secs * dice.roll(0.85, 1),
      tint: mixed(tint, GREY, dice.roll(0, grey), dice.roll(0.9, 1.02)),
      from: dice.roll(...ROLLING),
    });
    const n = Math.round(clamp(5 + reach * 0.36, 5, 13));
    for (let i = 0; i < n; i++) {
      const turn = ((i + dice.roll(-0.35, 0.35)) / n) * Math.PI * 2;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const half = reach * dice.roll(0.17, 0.36);
      const [far, quick] = [reach * dice.roll(0.2, 0.42), reach * dice.roll(1.1, 1.9)];
      this.#clouds.add({
        ...both,
        at: [x + c * far, half * dice.roll(-0.2, 0.12), z + s * far],
        way: [c * quick, 0, s * quick],
        book: BOOK.burst,
        size: half,
        grow: 0.4,
        secs: secs * dice.roll(0.7, 1),
        tint: mixed(tint, GREY, dice.roll(0, grey), dice.roll(0.86, 1.02)),
        from: dice.roll(...ROLLING),
        drag: 2.6,
        delay: dice.roll(0, 0.06),
      });
    }
  }

  fire({ x, y, z, size, secs = 1.4 }: Blaze): void {
    const dice = this.#dice;
    const life = Math.min(LONGEST, secs * 1.3);
    const bright = 1 + clamp(Math.round(size * 0.12), 0, 2);
    const dark = clamp(Math.round(2 + size * 0.14), 2, 5);
    for (let i = 0; i < bright + dark; i++) {
      const sooty = i >= bright;
      const [dx, dy, dz] = dice.way(0.85);
      const far = i ? size * dice.roll(...(sooty ? SOOTY : FLAMING)) : 0;
      const half = size * (sooty ? dice.roll(0.5, 0.85) : i ? dice.roll(0.4, 0.55) : 0.7);
      this.#clouds.add({
        at: [x + dx * far * 0.6, Math.max(half * 0.4, y + dy * far), z + dz * far * 0.6],
        way: [dx * far * 1.6, Math.abs(dy) * far * 1.4 + size * 0.2, dz * far * 1.6],
        book: sooty ? BOOK.burst : BOOK.blast,
        size: half,
        secs: life * (sooty ? dice.roll(1.2, 1.8) : dice.roll(0.9, 1.15)),
        tint: MATTER.smoke.tint,
        thick: sooty ? 0.9 : 0.97,
        from: sooty ? dice.roll(...ROLLING) : dice.roll(2, 7),
        fire: sooty ? 0 : dice.roll(1, 1.35),
        lift: sooty ? 4 : 3,
        drag: 2.4,
        rush: sooty ? 2 : 2.4,
        hold: sooty ? 0.3 : 0.42,
        delay: sooty ? dice.roll(0.1, 0.3) : i ? dice.roll(0.02, 0.1) : 0,
      });
    }
    this.#scars.veil(x, y + size * 0.6, z, size * 1.2, life * 1.4, 0.85);
    if (y < size * 1.4) this.ring(x, z, size * 1.1, "earth", 1.8);
  }

  thump(x: number, z: number, long: number, speed: number): void {
    if (long < 1.5) return;
    this.#clouds.add({
      at: [x, 0.05, z],
      size: long * (0.7 + speed * 0.03),
      secs: 1 + long * 0.1,
      tint: MATTER.concrete.tint,
      book: BOOK.gust,
      thick: 0.7,
      from: this.#dice.roll(...ROLLING),
      rush: 2.4,
    });
  }
}
