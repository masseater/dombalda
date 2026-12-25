import "#/type/index.ts";
import {
  BoxGeometry,
  CapsuleGeometry,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
} from "three/webgpu";
import type { Object3D, WebGPURenderer } from "three/webgpu";
import { LIVERY, loadModel, modelOf, Rig } from "#/cast/index.ts";
import { createPipeline, finishDraws, gazeAt, rendererOn } from "#/render/index.ts";
import type { Gaze, ViewPipeline } from "#/render/index.ts";
import { Daylight } from "#/sky/index.ts";
import type { Hour } from "#/sky/index.ts";

interface Show {
  width: number;
  height: number;
  models: string[];
  hour: Hour;
  gap: number;
  level: number;
  stage: number;
  whole: number;
  foe: boolean;
  scale: boolean;
}

interface Spot extends Gaze {
  high: number;
  x: number;
  z: number;
}

class Bench {
  readonly #view: ViewPipeline;
  readonly #camera: PerspectiveCamera;
  readonly #renderer: WebGPURenderer;

  constructor(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera) {
    this.#renderer = renderer;
    this.#camera = camera;
    this.#view = createPipeline(renderer, scene, camera, "high");
  }

  async look({ x, high, z, ...gaze }: Spot): Promise<void> {
    gazeAt(new Vector3(x, high, z), this.#camera, gaze);
    this.#view.render();
    await finishDraws(this.#renderer);
    this.#view.render();
  }
}

function measures(): Object3D {
  const all = new Group();
  const skin = new MeshStandardNodeMaterial({ color: 0xe8772e, roughness: 0.8 });
  const paint = new MeshStandardNodeMaterial({ color: 0xf0f0ee, roughness: 0.35 });
  const person = new Mesh(new CapsuleGeometry(0.24, 1.22), skin);
  person.position.set(9, 0.85, 9);
  const car = new Mesh(new BoxGeometry(4.6, 1.45, 1.8), paint);
  car.position.set(12, 0.72, 13);
  all.add(person, car);
  all.traverse((each) => {
    each.castShadow = each.receiveShadow = true;
  });
  return all;
}

async function open(show: Show): Promise<void> {
  const size = [show.width, show.height] as const;
  const renderer = await rendererOn(document.querySelector("canvas")!, size);
  await Promise.all(show.models.map(loadModel));
  const scene = new Scene();
  new Daylight(renderer, scene, 70, show.hour);
  const floor = new Mesh(
    new PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
    new MeshStandardNodeMaterial({ color: 0x6d6c69, roughness: 0.95 }),
  );
  floor.receiveShadow = true;
  scene.add(floor);
  if (show.scale) scene.add(measures());
  show.models.forEach((name, i) => {
    const rig = new Rig(modelOf(name), LIVERY[show.foe ? "foe" : "friend"]);
    rig.detail(show.level);
    if (show.stage >= 0) for (let at = show.stage; at < rig.stages.length; at++) rig.grow(at, 0);
    rig.gather(show.whole);
    rig.object.position.z = (i - (show.models.length - 1) / 2) * show.gap;
    scene.add(rig.object);
  });
  const camera = new PerspectiveCamera(30, show.width / show.height, 1, 5000);
  Object.assign(window, { bench: new Bench(renderer, scene, camera) });
}

Object.assign(window, { openBench: open });
