import {
  BoxGeometry,
  CapsuleGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
} from "three/webgpu";
import type { WebGPURenderer } from "three/webgpu";
import { Effects } from "#/effects/index.ts";
import { createPipeline, finishDraws, gazeAt, rendererOn } from "#/render/index.ts";
import type { Gaze, Quality, ViewPipeline } from "#/render/index.ts";
import { Daylight } from "#/sky/index.ts";
import type { Hour } from "#/sky/index.ts";

interface Show {
  width: number;
  height: number;
  hour: Hour;
  quality: Quality;
}

interface Spot extends Gaze {
  high: number;
}

type Trick = (effects: Effects, age: number) => void;

const once =
  (play: (effects: Effects) => void): Trick =>
  (effects, age) => {
    if (age === 0) play(effects);
  };

const struck = (power: number): Trick =>
  once((fx) => {
    fx.impact({ x: 0, y: 15, z: 0, dirX: 1, dirY: 0.2, power, tall: 27 });
  });

const hand = {};
const swing = (age: number): Vector3 =>
  new Vector3(Math.cos(age * 7 - 2) * 26, 6 + Math.sin(age * 5) * 5, Math.sin(age * 7 - 2) * 26);

const lamps = (age: number): Vector3[] =>
  [-1.6, 1.4].map((off, n) => swing(age + n * 0.012).add(new Vector3(off * 0.5, off, n)));

const TRICKS: Record<string, Trick> = {
  puff: once((fx) => {
    fx.puff({ x: 0, y: 12, z: 0, size: 10 });
  }),
  step: once((fx) => {
    fx.puff({ x: 0, y: 1, z: 0, size: 6, tone: "earth", secs: 1.6 });
  }),
  collapse: once((fx) => {
    fx.puff({ x: 0, y: 12, z: 0, size: 42 });
  }),
  smoke: once((fx) => {
    fx.puff({ x: 0, y: 6, z: 0, size: 18, tone: "smoke" });
  }),
  steam: once((fx) => {
    fx.puff({ x: 0, y: 14, z: 0, size: 8, tone: "steam", driftY: 12 });
  }),
  rubble: once((fx) => {
    fx.rubble({ x: 0, y: 14, z: 0, dirX: 0.4, dirY: 0.7, speed: 30, count: 60, size: 1.6 });
  }),
  glass: once((fx) => {
    fx.glass({ x: 0, y: 24, z: 0, dirX: 0.5, dirY: 0.2, speed: 22, count: 90, size: 1 });
  }),
  sparks: once((fx) => {
    fx.sparks({ x: 0, y: 14, z: 0, dirX: 0.5, dirY: 0.5, speed: 46, count: 40, size: 1 });
  }),
  fire: once((fx) => {
    fx.fire({ x: 0, y: 9, z: 0, size: 14, secs: 1.6 });
  }),
  blast: once((fx) => {
    fx.fire({ x: 0, y: 2, z: 0, size: 5 });
  }),
  flash: once((fx) => {
    fx.flash(0, 14, 0, 12);
  }),
  shock: once((fx) => {
    fx.shock(0, 0, 0, 24);
  }),
  crack: once((fx) => {
    fx.scar({ x: 0, z: 0, size: 14, kind: "crack" });
  }),
  crater: once((fx) => {
    fx.scar({ x: 0, z: 0, size: 14, kind: "crater" });
  }),
  scorch: once((fx) => {
    fx.scar({ x: 0, z: 0, size: 12, kind: "scorch" });
  }),
  drag: once((fx) => {
    fx.scar({ x: 0, z: 0, size: 12, kind: "drag", face: 0.5 });
  }),
  arc: once((fx) => {
    fx.arc(new Vector3(-22, 34, -8), new Vector3(6, 14, 3), 1.6);
  }),
  jab: struck(0.14),
  hit: struck(0.42),
  ult: struck(1),
  kill: struck(1.5),
  land: once((fx) => {
    fx.shock(0, 0, 0, 20);
    fx.scar({ x: 0, z: 0, size: 13, kind: "crater" });
    fx.rubble({ x: 0, y: 1, z: 0, dirY: 1, spread: 1.4, speed: 34, count: 22, size: 1.2 });
  }),
  dust: (fx, age) => {
    if (age < 0.9) fx.trail(hand, swing(age), 3, "dust");
  },
  scrape: (fx, age) => {
    if (age < 0.9) fx.trail(hand, swing(age).setY(0.5), 2, "sparks");
  },
  sweep: (fx, age) => {
    if (age < 0.5) fx.sweep(hand, { at: swing(age), wide: 3.4, team: "friend", lamps: lamps(age) });
  },
  claw: (fx, age) => {
    if (age < 0.5) fx.sweep(hand, { at: swing(age), wide: 2.6, team: "foe", lamps: lamps(age) });
  },
  gather: (fx, age) => {
    if (age < 1.2)
      fx.gather(hand, { to: new Vector3(0, 17, 0), reach: 42, power: Math.min(1, 0.2 + age) });
  },
  peel: once((fx) => {
    fx.peel({ x: -42, z: 8, face: 0.15, long: 90, wide: 15 });
  }),
  crumbs: (fx, age) => {
    if (age < 2) fx.crumbs({ x: 0, y: 20, z: 0 });
  },
  wall: once((fx) => {
    fx.rubble({ x: 0, y: 16, z: 0, dirX: 0.7, dirY: 0.4, speed: 34, count: 40, size: 1.5 });
  }),
  tail: (fx, age) => {
    if (age < 0.9) fx.trail(hand, swing(age), 2, "arc");
  },
};

const TICK = 1 / 60;

function scenery(): Mesh[] {
  const paint = (color: number, roughness = 0.9) =>
    new MeshStandardNodeMaterial({ color, roughness });
  const floor = new Mesh(new PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), paint(0x59595a));
  const block = (w: number, h: number, d: number, x: number, z: number, color: number): Mesh => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), paint(color));
    mesh.position.set(x, h / 2, z);
    return mesh;
  };
  const person = new Mesh(new CapsuleGeometry(0.24, 1.22), paint(0xe8772e));
  person.position.set(13, 0.85, 16);
  const all = [
    floor,
    block(24, 36, 20, -46, -34, 0xb8b1a3),
    block(20, 22, 26, 42, -44, 0x9b7764),
    block(4.6, 1.45, 1.8, 17, 18, 0xf0f0ee),
    block(1.6, 27, 1.6, 15, -6, 0x2f6f8c),
    person,
  ];
  for (const each of all) each.receiveShadow = each.castShadow = true;
  return all;
}

class Booth {
  readonly #view: ViewPipeline;
  readonly #camera: PerspectiveCamera;
  readonly #renderer: WebGPURenderer;
  readonly #effects: Effects;
  #trick: Trick = () => {};
  #age = 0;

  constructor(renderer: WebGPURenderer, scene: Scene, effects: Effects, show: Show) {
    this.#renderer = renderer;
    this.#camera = new PerspectiveCamera(36, show.width / show.height, 1, 5000);
    this.#effects = effects;
    this.#view = createPipeline(renderer, scene, this.#camera, show.quality);
  }

  aim({ high, ...gaze }: Spot): void {
    gazeAt(new Vector3(0, high, 0), this.#camera, gaze);
  }

  play(name: string): void {
    const trick = TRICKS[name];
    if (!trick) throw new Error("知らない効果 " + name + "：" + Object.keys(TRICKS).join(" "));
    this.#effects.clear();
    this.#trick = trick;
    this.#age = 0;
    trick(this.#effects, 0);
    this.#effects.step(1e-4, this.#camera);
  }

  async until(age: number): Promise<number> {
    let spent = 0;
    let turns = 0;
    while (this.#age < age - 1e-6) {
      const secs = Math.min(TICK, age - this.#age);
      this.#age += secs;
      this.#trick(this.#effects, this.#age);
      const from = performance.now();
      this.#effects.step(secs, this.#camera);
      spent += performance.now() - from;
      turns++;
    }
    this.#view.render();
    await finishDraws(this.#renderer);
    this.#view.render();
    return turns ? spent / turns : 0;
  }
}

async function open(show: Show): Promise<void> {
  const size = [show.width, show.height] as const;
  const renderer = await rendererOn(document.querySelector("canvas")!, size);
  const scene = new Scene();
  const daylight = new Daylight(renderer, scene, 120, show.hour);
  const effects = await Effects.open(renderer, show.quality, daylight.sun);
  scene.add(...scenery(), effects.object);
  Object.assign(window, { booth: new Booth(renderer, scene, effects, show) });
}

Object.assign(window, { openBooth: open });
