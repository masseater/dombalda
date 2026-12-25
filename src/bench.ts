import "#/type/index.ts";
import {
  BoxGeometry,
  CapsuleGeometry,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { LIVERY, loadModel, modelOf, Rig } from "#/cast/index.ts";
import { createPipeline, finishDraws } from "#/render/index.ts";
import type { ViewPipeline } from "#/render/index.ts";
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
  foe: boolean;
  scale: boolean;
}

interface Gaze {
  turn: number;
  tilt: number;
  far: number;
  high: number;
  x: number;
  z: number;
  wide: number;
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

  async look({ turn, tilt, far, high, x, z, wide }: Gaze): Promise<void> {
    const [a, e] = [(turn * Math.PI) / 180, (tilt * Math.PI) / 180];
    const heart = new Vector3(x, high, z);
    this.#camera.fov = wide;
    this.#camera.position
      .set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e))
      .multiplyScalar(far)
      .add(heart);
    this.#camera.lookAt(heart);
    this.#camera.updateProjectionMatrix();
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
  const canvas = document.querySelector("canvas")!;
  const renderer = new WebGPURenderer({ canvas, antialias: false });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setSize(show.width, show.height);
  await renderer.init();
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
    rig.object.position.z = (i - (show.models.length - 1) / 2) * show.gap;
    scene.add(rig.object);
  });
  const camera = new PerspectiveCamera(30, show.width / show.height, 1, 5000);
  Object.assign(window, { bench: new Bench(renderer, scene, camera) });
}

Object.assign(window, { openBench: open });
