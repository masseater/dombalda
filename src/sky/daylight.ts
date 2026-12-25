import { Vector3 } from "three/webgpu";
import type { DirectionalLight, HemisphereLight, Scene, WebGPURenderer } from "three/webgpu";
import { air, lamps } from "#/render/index.ts";
import { LOOKS, lookAt } from "./looks.ts";
import type { Hour, HourLook } from "./looks.ts";
import { Around } from "./around.ts";
import { fill, skyDome, sunLight } from "./sky.ts";

const DOME = 3600;
const AWAY = 420;

export class Daylight {
  readonly #renderer: WebGPURenderer;
  readonly #scene: Scene;
  readonly #sun: DirectionalLight;
  readonly #fill: HemisphereLight;
  readonly #moves: boolean;
  readonly #from = new Vector3();

  constructor(renderer: WebGPURenderer, scene: Scene, reach: number, hour?: Hour) {
    this.#renderer = renderer;
    this.#scene = scene;
    this.#moves = hour === undefined;
    this.#sun = sunLight(reach, 4096, AWAY);
    this.#fill = fill();
    this.#set(hour ? LOOKS[hour] : lookAt(0));
    scene.environmentNode = new Around();
    (scene as unknown as { fogNode: unknown }).fogNode = air.fog();
    scene.add(skyDome(renderer, DOME), this.#sun, this.#sun.target, this.#fill);
    this.follow(new Vector3());
  }

  get sun(): DirectionalLight {
    return this.#sun;
  }

  turn(clock: number): void {
    if (this.#moves) this.#set(lookAt(clock));
  }

  #set(look: HourLook): void {
    air.turn(look);
    lamps.value = look.lamps;
    this.#renderer.toneMappingExposure = look.exposure;
    this.#scene.environmentIntensity = look.around;
    this.#sun.color.set(look.sun);
    this.#sun.intensity = look.sunPower;
    this.#fill.color.set(look.mid);
    this.#fill.groundColor.set(look.ground);
    this.#fill.intensity = look.ambient;
    this.#from.copy(air.sun.value);
  }

  follow(at: Vector3): void {
    this.#sun.target.position.copy(at);
    this.#sun.position.copy(at).addScaledVector(this.#from, AWAY);
  }
}
