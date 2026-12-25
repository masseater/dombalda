import { Vector3 } from "three/webgpu";
import type { DirectionalLight, Scene, WebGPURenderer } from "three/webgpu";
import { Air, lamps } from "#/render/index.ts";
import { LOOKS } from "./looks.ts";
import type { Hour, HourLook } from "./looks.ts";
import { environment, fill, skyDome, sunLight } from "./sky.ts";

const DOME = 3600;
const AWAY = 420;

export class Daylight {
  readonly look: HourLook;
  readonly #sun: DirectionalLight;
  readonly #from: Vector3;

  constructor(renderer: WebGPURenderer, scene: Scene, hour: Hour, reach: number) {
    const look = LOOKS[hour];
    this.look = look;
    lamps.value = look.lamps;
    renderer.toneMappingExposure = look.exposure;
    scene.environment = environment(renderer, look).texture;
    scene.environmentIntensity = look.around;
    (scene as unknown as { fogNode: unknown }).fogNode = new Air(look).fog();
    this.#sun = sunLight(look, reach, 4096, AWAY);
    this.#from = new Vector3(...look.sunDir).normalize();
    scene.add(skyDome(renderer, look, DOME, true), this.#sun, this.#sun.target, fill(look));
    this.follow(new Vector3());
  }

  follow(at: Vector3): void {
    this.#sun.target.position.copy(at);
    this.#sun.position.copy(at).addScaledVector(this.#from, AWAY);
  }
}
